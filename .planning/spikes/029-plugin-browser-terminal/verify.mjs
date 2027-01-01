/** Behavior checks for the design fixture, separate from production test gates. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BrowserPrototype } from "./terminal.mjs";
import { visibleWidth, stripTerminalSequences } from "@earendil-works/pi-tui";
const key = {
  down: "\x1b[B",
  up: "\x1b[A",
  right: "\x1b[C",
  left: "\x1b[D",
  next: "\x1b[6~",
  previous: "\x1b[5~",
  end: "\x1b[F",
  home: "\x1b[H",
  enter: "\r",
  escape: "\x1b",
  // The control keys of the row above a list.
  scope: "\x13",
  filters: "\x06",
  actions: "\x01",
  add: "\x0e",
  bootstrap: "\x02",
  clear: "\x0c",
};
function fixture(scenario = "mixed", columns = 100, rows = 32) {
  const size = { columns, rows };
  let closed = false;
  const app = new BrowserPrototype(
    () => app.render(),
    () => {
      closed = true;
      app.dispose();
    },
    () => size,
    scenario,
  );
  app.render();
  return {
    app,
    size,
    key: (k) => app.handleInput(key[k] || k),
    /** Presses Tab until the numbered tab shows. */
    tab: (number) => {
      for (let i = 0; i < 6 && app.tab !== number - 1; i++) app.handleInput("\t");
    },
    text: () => app.render().map(stripTerminalSequences).join("\n"),
    closed: () => closed,
  };
}
/** Turns every status filter on, so Browse lists installed plugins too. */
function showEveryStatus(app) {
  app.statusFilters = new Set(["installed", "available", "unavailable", "partial", "remote"]);
  app.render();
}
test("all history is reachable at every terminal height without scrollback", () => {
  for (const rows of [20, 24, 32, 40]) {
    const f = fixture("messages", 80, rows);
    const found = new Set();
    for (let i = 0; i < 120; i++) {
      const screen = f.app.render();
      assert.equal(screen.length, rows);
      assert.ok(screen.every((l) => visibleWidth(l) <= 80));
      for (const item of f.app.activeItems.slice(f.app.offset, f.app.offset + f.app.capacity))
        found.add(f.app.text(item));
      if (f.app.offset === f.app.maxOffset) break;
      f.key("next");
    }
    assert.equal(found.size, 105);
    assert.match(f.text(), /Messages \(100\+\)/);
    f.app.dispose();
  }
});
test("scrollbar arrows move one entry, paging moves one viewport, dragging reaches the end", () => {
  const f = fixture("messages");
  const a = f.app,
    click = (x, y, b = 0) => {
      f.key(`\x1b[<${b};${x + 1};${y + 1}M`);
      if (b === 0) f.key(`\x1b[<${b};${x + 1};${y + 1}m`);
    };
  const size = a.capacity;
  click(a.width - 4, a.listTop + a.listHeight - 1);
  assert.equal(a.offset, 1);
  f.key("next");
  assert.equal(a.offset, size + 1);
  f.key("previous");
  assert.equal(a.offset, 1);
  click(a.width - 4, a.listTop);
  assert.equal(a.offset, 0);
  // A drag: the press on the thumb, then motion with the button held.
  f.key(`\x1b[<0;${a.width - 3};${a.listTop + a.thumbStart + 1}M`);
  click(a.width - 4, a.listTop + a.listHeight - 2, 32);
  assert.equal(a.offset, a.maxOffset);
  f.key("\x1b[<0;97;25m");
  f.key("home");
  assert.equal(a.offset, 0);
  a.dispose();
});
test("resizing preserves a visible focused item and full wrapped option labels", () => {
  const f = fixture("messages");
  for (let i = 0; i < 14; i++) f.key("down");
  f.size.rows = 24;
  f.app.render();
  assert.ok(f.app.cursor >= f.app.offset && f.app.cursor < f.app.offset + f.app.capacity);
  f.app.openOperation("install", f.app.plugins[9]);
  f.size.columns = 60;
  f.app.render();
  assert.match(f.text(), /User \(all projects\)/);
  assert.ok(f.app.render().every((l) => visibleWidth(l) <= 60));
  f.app.dispose();
});
test("next interaction dismisses feedback without clearing history; idle expires after ten seconds", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = fixture();
  f.app.notify("Completed");
  assert.match(f.text(), /Completed/);
  t.mock.timers.tick(9999);
  assert.ok(f.app.notice);
  f.key("down");
  assert.equal(f.app.notice, null);
  assert.equal(f.app.messages.length, 1);
  f.app.notify("Another result");
  t.mock.timers.tick(10000);
  assert.equal(f.app.notice, null);
  assert.equal(f.app.messages.length, 2);
  f.app.dispose();
});
test("scope and configuration remain independent and uninstall starts with prune", () => {
  const f = fixture();
  f.app.openOperation("uninstall", f.app.plugins[1]);
  f.app.render();
  assert.equal(f.app.target.scope, "user");
  assert.equal(f.app.target.prune, true);
  // Only the User scope holds the plugin, so the form shows the scope and offers no choice.
  assert.match(f.text(), /Scope: User \(all projects\)/);
  assert.doesNotMatch(f.text(), /Project \(this repository\)/);
  // Only Base declares it, so the form names that configuration and offers no choice either.
  assert.match(f.text(), /Configuration: Base\s*\n/);
  assert.doesNotMatch(f.text(), /\( \) Local/);
  assert.equal(f.app.target.local, false);
  // With both configurations declaring it, the form offers the choice.
  f.app.back();
  f.app.installations.get("formatter@marketplace-01:user").layers = ["base", "local"];
  f.app.openOperation("uninstall", f.app.plugins[1]);
  f.app.render();
  f.key("right");
  assert.equal(f.app.target.local, true);
  assert.equal(f.app.cursor, 1);
  assert.equal(f.app.target.scope, "user");
  f.app.installations.get("formatter@marketplace-01:user").layers = ["base"];
  f.app.execute();
  assert.match(f.app.messages[0].command, /--scope user --local --prune/);
  assert.equal(f.app.messages[0].error, true);
  assert.equal(f.app.installations.has("formatter@marketplace-01:user"), true);
  f.app.target.local = false;
  f.app.execute();
  assert.equal(f.app.installations.has("formatter@marketplace-01:user"), false);
  f.app.dispose();
});
test("marketplace selection survives search and paging; empty selection has no plugins", () => {
  const f = fixture();
  f.key("filters");
  f.app.selectedMarkets.clear();
  f.app.render();
  f.app.marketQuery = "marketplace-30";
  f.app.render();
  const index = f.app.activeItems.findIndex((i) => f.app.text(i).includes("marketplace-30"));
  f.app.activeItems[index].run();
  f.app.marketQuery = "";
  f.app.render();
  f.key("end");
  assert.ok(f.app.selectedMarkets.has("marketplace-30"));
  f.key("escape");
  assert.equal(f.app.activeItems.length, 1);
  f.app.selectedMarkets.clear();
  f.app.render();
  assert.equal(f.app.activeItems.length, 0);
  f.app.dispose();
});
test("every read view starts with all scopes and bootstrap remains available when absent", () => {
  const f = fixture("empty");
  for (let tab = 0; tab < 5; tab++) {
    f.app.switchTab(tab);
    f.app.render();
    assert.equal(
      f.app.scopes[["Browse", "Installed", "Marketplaces", "Pending", "Messages"][tab]],
      "all",
    );
  }
  f.app.switchTab(2);
  f.app.render();
  assert.ok(f.app.activeControls.some((c) => f.app.text(c).includes("Bootstrap")));
  f.app.openOperation("bootstrap");
  f.app.execute();
  assert.ok(f.app.markets.some((m) => m.name === "claude-plugins-official"));
  f.app.dispose();
});
test("partial install requires explicit choice, and success leaves the browser open for reload", () => {
  const f = fixture();
  f.app.openOperation("install", f.app.plugins[0]);
  f.app.execute();
  assert.equal(f.app.messages[0].error, true);
  // Only Project scope has this plugin's marketplace, so the install goes there.
  assert.equal(f.app.target.scope, "project");
  assert.equal(f.app.installations.has("review-kit@community-tools:project"), false);
  f.app.target.partial = true;
  f.app.execute();
  assert.equal(f.app.installations.has("review-kit@community-tools:project"), true);
  assert.equal(f.closed(), false);
  assert.match(f.text(), /Reload now/);
  f.key("r");
  assert.equal(f.closed(), false);
  f.key("escape");
  f.key("\x12");
  assert.equal(f.closed(), true);
});
test("typed search uses real command terms, quoted phrases, and ranking", () => {
  const f = fixture();
  f.key("/");
  for (const c of "review agents") f.key(c);
  f.key("enter");
  assert.equal(f.app.query, "review agents");
  assert.equal(f.app.activeItems.length, 1);
  assert.match(f.app.text(f.app.activeItems[0]), /review-kit/);
  f.app.query = '"skills and agents"';
  f.app.render();
  assert.equal(f.app.activeItems.length, 1);
  f.app.query = '"agents skills"';
  f.app.render();
  assert.equal(f.app.activeItems.length, 0);
  f.app.dispose();
});
test("installations in two scopes remain independent; wrong-scope uninstall fails cleanly", () => {
  const f = fixture(),
    // A plugin of a User marketplace can go to both scopes.
    p = f.app.plugins[9],
    id = f.app.pluginId(p);
  const initialCount = f.app.installations.size;
  f.app.openOperation("install", p);
  f.app.target.partial = true;
  f.app.execute();
  f.app.openOperation("install", p);
  f.app.target.scope = "project";
  f.app.target.partial = true;
  f.app.execute();
  assert.equal(f.app.installations.size, initialCount + 2);
  // The Project install recorded the User marketplace in Project scope (CMP-3).
  assert.ok(f.app.markets.some((m) => m.name === p.market && m.scope === "project"));
  f.app.openOperation("uninstall", f.app.pluginView(p, "user"));
  f.app.execute();
  assert.ok(f.app.installations.has(`${id}:project`));
  assert.ok(!f.app.installations.has(`${id}:user`));
  f.app.openOperation("uninstall", f.app.pluginView(p, "project"));
  f.app.target.scope = "user";
  f.app.execute();
  assert.equal(f.app.messages[0].error, true);
  assert.ok(f.app.installations.has(`${id}:project`));
  f.app.dispose();
});
test("retry repeats the failed intent and preserves its target options", () => {
  const f = fixture();
  f.app.openOperation("install", f.app.plugins[0]);
  f.app.target.partial = true;
  f.app.target.local = true;
  f.app.failNext = true;
  f.app.execute();
  const message = f.app.messages[0];
  assert.ok(message.intent);
  assert.ok(!f.app.installations.has("review-kit@community-tools:project"));
  f.app.go("message", { message });
  f.app.render();
  f.app.activeItems.find((i) => f.app.text(i) === "Retry").run();
  assert.ok(f.app.installations.get("review-kit@community-tools:project").local);
  assert.equal(f.app.messages[0].error, false);
  f.app.dispose();
});
test("batch installs emit one valid command per plugin; marketplace bulk targets use @", () => {
  const f = fixture();
  f.app.openOperation("install", [f.app.plugins[20], f.app.plugins[21]]);
  f.app.execute();
  assert.equal(f.app.messages[0].error, false);
  // Only Project scope can take both: marketplace-20 is not added to User scope.
  assert.deepEqual(f.app.messages[0].command.split("\n"), [
    "/claude:plugin install tool-20@marketplace-20 --scope project",
    "/claude:plugin install tool-21@marketplace-21 --scope project",
  ]);
  f.app.openOperation("fetch", f.app.markets[4]);
  f.app.execute();
  assert.match(f.app.messages[0].command, /fetch @marketplace-04/);
  f.app.dispose();
});
test("installed and unavailable entries cannot be selected for batch install", () => {
  const f = fixture();
  showEveryStatus(f.app);
  for (const cursor of [1, 3]) {
    f.app.cursor = cursor;
    f.app.render();
    f.key(" ");
  }
  assert.equal(f.app.selected.size, 0);
  f.app.activeItems[6].select();
  f.key("i");
  assert.equal(f.app.page, "operation");
  assert.equal(f.app.detail.subject.length, 1);
  f.app.dispose();
});
test("both-scope routes retain the real no-scope command contract", () => {
  const f = fixture();
  // A both-scope action has nothing to choose, so it runs from the row that names it.
  f.tab(6);
  for (const k of ["down", "enter", "enter"]) f.key(k);
  assert.equal(f.app.page, "root");
  assert.equal(f.app.messages[0].command, "/claude:plugin import");
  f.app.openOperation("apply", undefined, true);
  assert.deepEqual(f.app.pendingPlan(), []);
  assert.deepEqual([...f.app.reloadScopes], ["project", "user"]);
  assert.equal(f.app.messages[0].command, "/claude:plugin apply");
  f.app.dispose();
});

test("Import runs the chosen scope immediately and restores focus to Settings", () => {
  for (const [width, height] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", width, height);
    const a = f.app;
    f.tab(6);
    f.key("down");
    assert.match(f.text(), /❯ Import\s*\n\s*Add marketplaces and plugins from Claude Code/);
    for (const [index, scope] of ["all", "project", "user"].entries()) {
      f.key("enter");
      assert.match(f.text(), /❯ All/);
      assert.match(f.text(), /Enter import/);
      assert.deepEqual(
        a.activeItems.map((item) => a.text(item)),
        ["Scope", "All", "Project", "User"],
      );
      assert.ok(a.activeItems.every((item) => !item.choice && !item.toggle));
      for (let i = 0; i < index; i++) f.key("down");
      assert.equal(a.messages.length, index);
      f.key("enter");
      assert.equal(a.page, "root");
      assert.equal(a.tab, 5);
      assert.equal(a.text(a.activeItems[a.cursor]), "Import");
      assert.equal(a.messages.length, index + 1);
      assert.equal(a.messages[0].scope, scope);
      assert.equal(
        a.messages[0].command,
        "/claude:plugin import" + (scope === "all" ? "" : " --scope " + scope),
      );
    }
    a.dispose();
  }
});

test("Reset previews each scope, keeps the data choice and requires confirmation", () => {
  for (const [index, scope] of ["all", "project", "user"].entries()) {
    const f = fixture("mixed", 60, 20);
    const a = f.app;
    f.tab(6);
    assert.equal(a.activeItems.filter((item) => a.text(item).startsWith("Reset")).length, 1);
    for (const k of ["down", "down", "enter"]) f.key(k);
    assert.match(f.text(), /❯ All/);
    assert.match(f.text(), /Enter preview/);
    for (let i = 0; i < index; i++) f.key("down");
    f.key("enter");
    const targets = ["Project and User", "Project", "User"][index];
    assert.equal(a.header(), "Reset " + targets + "?");
    assert.match(f.text(), /Delete saved plugin data before rebuilding/);
    assert.equal(a.confirmRemoval, false);
    f.key("enter");
    assert.equal(a.page, "operation");
    assert.equal(a.messages.length, 0);
    assert.equal(a.text(a.activeItems[a.cursor]), ["All", "Project", "User"][index]);
    for (const k of ["end", " ", "home"]) f.key(k);
    for (let i = 0; i < index; i++) f.key("down");
    f.key("enter");
    assert.match(f.text(), /Keep saved plugin data/);
    assert.equal(a.confirmRemoval, false);
    f.key("right");
    f.key("enter");
    assert.equal(a.page, "root");
    assert.equal(
      a.messages[0].command,
      "/claude:plugin reset" + (index ? " --scope " + scope : "") + " --keep-data",
    );
    assert.equal(a.text(a.activeItems[a.cursor]), "Reset");
    f.key("enter");
    assert.match(f.text(), /❯ All/);
    assert.match(f.text(), /\[ \] Keep data/);
    a.dispose();
  }
});

test("bulk action menus offer each command once and run the chosen scope", () => {
  for (const [page, label, op] of [
    ["bulk", "Update plugins", "update"],
    ["bulk", "Reinstall plugins", "reinstall"],
    ["bulk", "Fetch plugins", "fetch"],
    ["market-bulk", "Update marketplaces", "marketplace update"],
  ]) {
    const f = fixture();
    const a = f.app;
    a.go(page);
    const menu = a.items().filter((item) => a.text(item).startsWith(label.split(" ")[0]));
    assert.deepEqual(
      menu.map((item) => a.text(item)),
      [label],
    );
    menu[0].run();
    assert.match(f.text(), /❯ All/);
    assert.deepEqual(
      a.activeItems.slice(0, 4).map((item) => a.text(item)),
      ["Scope", "All", "Project", "User"],
    );
    f.key("down");
    f.key("enter");
    assert.equal(a.messages[0].command, "/claude:plugin " + op + " --scope project");
    a.dispose();
  }
});

test("Escape cancels Import and a mouse choice runs only its scope", () => {
  const f = fixture();
  const a = f.app;
  f.tab(6);
  for (const k of ["down", "enter", "down", "escape"]) f.key(k);
  assert.equal(a.page, "root");
  assert.equal(a.messages.length, 0);
  f.key("enter");
  const y = rowOf(f, "User");
  click(f, 6, y);
  assert.equal(a.messages.length, 0);
  click(f, 6, y);
  assert.equal(a.messages[0].command, "/claude:plugin import --scope user");
  assert.equal(a.page, "root");
  a.dispose();
});

test("Retry keeps a failed Import's scope after another import", () => {
  const f = fixture("failure");
  const a = f.app;
  f.tab(6);
  for (const k of ["down", "enter", "down", "enter"]) f.key(k);
  assert.match(f.text(), /Import failed/);
  f.key("up");
  f.key("enter");
  assert.equal(a.messages[0].command, "/claude:plugin import");
  f.tab(5);
  f.key("down");
  f.key("enter");
  assert.match(f.text(), /❯ Retry/);
  f.key("enter");
  assert.equal(a.messages[0].command, "/claude:plugin import --scope project");
  assert.equal(a.messages[0].error, false);
  assert.equal(a.page, "root");
  a.dispose();
});

test("radio clicks select the displayed value, including wrapped scope options", () => {
  const f = fixture();
  const clickText = (text) => {
    const lines = f.text().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    assert.ok(y >= 0, `Missing choice: ${text}`);
    const x = lines[y].indexOf(text);
    f.key(`\x1b[<0;${x + 1};${y + 1}M`);
    f.key(`\x1b[<0;${x + 1};${y + 1}m`);
  };
  clickText("All");
  assert.equal(f.app.scopes.Browse, "all");
  clickText("User");
  assert.equal(f.app.scopes.Browse, "user");
  clickText("Project");
  assert.equal(f.app.scopes.Browse, "project");
  // A click on a control leaves the keyboard on the list.
  assert.equal(f.app.focus, -1);
  f.app.openOperation("install", f.app.plugins[9]);
  f.size.columns = 60;
  f.size.rows = 24;
  clickText("Project");
  assert.equal(f.app.target.scope, "project");
  clickText("User");
  assert.equal(f.app.target.scope, "user");
  clickText("User");
  assert.equal(f.app.target.scope, "user");
  clickText("Local");
  assert.equal(f.app.target.local, true);
  clickText("Base");
  assert.equal(f.app.target.local, false);
  f.app.dispose();
});

test("each list retains its own search without hiding unrelated tabs", () => {
  const f = fixture();
  f.key("/");
  f.key("review");
  f.key("enter");
  f.key("right");
  assert.equal(f.app.query, "");
  assert.match(f.text(), /formatter/);
  f.key("/");
  f.key("formatter");
  f.key("enter");
  f.key("right");
  assert.equal(f.app.query, "");
  assert.match(f.text(), /community-tools/);
  f.key("/");
  f.key("marketplace-30");
  f.key("enter");
  f.key("left");
  assert.equal(f.app.query, "formatter");
  f.key("left");
  assert.equal(f.app.query, "review");
  f.key("right");
  f.key("right");
  assert.equal(f.app.query, "marketplace-30");
  assert.equal(f.app.activeItems.length, 1);
  f.app.dispose();
});

test("plugin descriptions precede actions without becoming selectable rows", () => {
  const f = fixture("mixed", 80, 24);
  f.key("enter");
  const screen = f.text();
  const description = "Review changes with skills and agents.";
  assert.ok(screen.includes(description));
  assert.ok(screen.indexOf(description) < screen.indexOf("❯ Install"));
  assert.equal(f.app.text(f.app.activeItems[0]), "Install");
  assert.equal(f.app.render().length, 24);
  f.app.dispose();
});

test("batch options expose all selected targets even when search hides some", () => {
  const f = fixture("mixed", 80, 24);
  showEveryStatus(f.app);
  for (const item of f.app.activeItems.slice(20)) item.select();
  f.app.query = "tool-20";
  f.app.render();
  f.key("i");
  assert.match(f.text(), /Install · 11 plugins/);
  const review = f.app.activeItems.find((item) => f.app.text(item) === "Selected plugins (11)");
  assert.ok(review);
  f.app.target.local = true;
  review.run();
  f.app.render();
  assert.equal(f.app.activeItems.length, 11);
  assert.match(f.text(), /tool-20@marketplace-20/);
  f.key("end");
  assert.match(f.text(), /tool-30@marketplace-30/);
  f.key("escape");
  assert.equal(f.app.page, "operation");
  assert.equal(f.app.target.local, true);
  assert.equal(f.app.detail.subject.length, 11);
  assert.ok(f.app.activeItems.some((item) => f.app.text(item) === "Install 11 plugins"));
  f.app.dispose();
});

test("Browse plugins opens the marketplace's own list, and Escape returns to its details", () => {
  const f = fixture(),
    a = f.app;
  a.query = "review";
  a.scopes.Browse = "project";
  a.switchTab(2);
  a.go("market", { market: a.markets[1] });
  a.render();
  a.activeItems.find((item) => a.text(item) === "Browse plugins (1)").run();
  assert.equal(a.page, "market-plugins");
  // The installed plugin stays in the list, marked and without a checkbox.
  assert.match(f.text(), /‹ marketplace-01/);
  assert.match(f.text(), /❯ {5}● formatter \(installed\) {2}\[user\]/);
  assert.equal(a.activeItems[0].select, undefined);
  for (const c of "zz") f.key(c);
  assert.match(f.text(), /No plugins match “zz”\. Esc clears the search\./);
  f.key("escape");
  f.key("escape");
  assert.equal(a.activeItems.length, 1);
  f.key("escape");
  assert.equal(a.page, "market");
  assert.equal(f.closed(), false);
  // The Browse tab keeps its own search and scope.
  assert.equal(a.queries.Browse, "review");
  assert.equal(a.scopes.Browse, "project");
  a.dispose();
});

test("clicking a checkbox toggles selection without opening plugin details", () => {
  const f = fixture();
  const y = f.app.listTop + 1;
  f.key(`\x1b[<0;6;${y}M`);
  f.key(`\x1b[<0;6;${y}m`);
  assert.equal(f.app.page, "root");
  assert.equal(f.app.selected.size, 1);
  f.key(`\x1b[<0;6;${f.app.listTop + 1}M`);
  f.key(`\x1b[<0;6;${f.app.listTop + 1}m`);
  assert.equal(f.app.selected.size, 0);
  f.key(`\x1b[<0;12;${f.app.listTop + 1}M`);
  f.key(`\x1b[<0;12;${f.app.listTop + 1}m`);
  assert.equal(f.app.page, "plugin");
  f.app.dispose();
});

test("focused search Escape clears then returns to results; list Escape closes", () => {
  for (const query of ["review", "nothing-matches-this-query"]) {
    const f = fixture("mixed", 60, 20);
    f.key("/");
    f.key(query);
    assert.match(f.text(), /Esc clear/);
    f.key("escape");
    assert.equal(f.app.query, "");
    assert.equal(f.app.editing, "query");
    assert.equal(f.closed(), false);
    assert.match(f.text(), /Esc results/);
    f.key("escape");
    assert.equal(f.app.editing, null);
    assert.equal(f.app.focus, -1);
    assert.equal(f.closed(), false);
    f.key("escape");
    assert.equal(f.closed(), true);
  }
  const f = fixture();
  f.key("/");
  f.key("review");
  f.key("down");
  assert.equal(f.app.editing, null);
  assert.equal(f.app.query, "review");
  assert.match(f.text(), /Esc clear search/);
  f.key("escape");
  assert.equal(f.app.query, "");
  assert.equal(f.closed(), false);
  f.key("escape");
  assert.equal(f.closed(), true);
});

test("full plugin details remain readable through paging and resize", () => {
  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows);
    const paragraphs = Array.from(
      { length: 45 },
      (_, i) => `Detail ${String(i).padStart(2, "0")}: complete content.`,
    );
    f.app.plugins[0].description = paragraphs.join("\n");
    f.app.go("plugin", { plugin: f.app.plugins[0] });
    assert.match(f.text(), /Info/);
    f.app
      .items()
      .find((item) => f.app.text(item) === "Info")
      .run();
    f.app.render();
    f.key("down");
    assert.equal(f.app.offset, 1);
    f.key("up");
    assert.equal(f.app.offset, 0);
    let seen = "";
    for (let page = 0; page < 60; page++) {
      const screen = f.app.render();
      assert.equal(screen.length, rows);
      assert.ok(screen.every((line) => visibleWidth(line) <= columns));
      seen += f.text();
      if (f.app.offset === f.app.maxOffset) break;
      f.key("next");
    }
    for (const paragraph of paragraphs) assert.ok(seen.includes(paragraph), paragraph);
    assert.doesNotMatch(f.text(), /❯/);
    f.size.columns = 60;
    f.key("end");
    assert.match(f.text(), /Detail 44/);
    f.key("escape");
    assert.equal(f.app.page, "plugin");
    assert.equal(f.app.text(f.app.activeItems[0]), "Install");
    f.app.dispose();
  }
});

test("uninstall review names scope and data effects and requires confirmation", () => {
  const f = fixture("mixed", 80, 24),
    a = f.app,
    p = a.plugins[1];
  const initialCount = a.installations.size;
  a.installations.set(`${a.pluginId(p)}:project`, { ...p, scope: "project" });
  a.openOperation("uninstall", p);
  a.items()
    .find((item) => a.text(item) === "Uninstall")
    .run();
  assert.equal(a.page, "removal");
  assert.match(f.text(), /User \/ Base/);
  assert.match(f.text(), /Delete saved plugin data/);
  assert.match(f.text(), /Prune unused dependency/);
  assert.match(f.text(), /formatter@marketplace-01/);
  assert.equal(a.installations.size, initialCount + 1);
  assert.equal(a.confirmRemoval, false);
  f.key("enter");
  assert.equal(a.page, "operation");
  assert.equal(a.installations.size, initialCount + 1);
  a.target.keep = true;
  a.target.prune = false;
  a.items()
    .find((item) => a.text(item) === "Uninstall")
    .run();
  assert.match(f.text(), /Keep saved plugin data/);
  assert.match(f.text(), /Leave unused dependency/);
  f.key("right");
  assert.equal(a.confirmRemoval, true);
  f.key("enter");
  assert.equal(a.installations.has(`${a.pluginId(p)}:user`), false);
  assert.equal(a.installations.has(`${a.pluginId(p)}:project`), true);
  assert.equal(f.closed(), false);
  a.dispose();
});

test("uninstall retains a declaration in the other configuration", () => {
  const f = fixture(),
    a = f.app,
    p = a.installations.get("formatter@marketplace-01:user");
  const initialCount = a.installations.size;
  p.layers = ["base", "local"];
  a.openOperation("uninstall", p);
  assert.match(a.removalPlan().lines.join("\n"), /installation and saved data remain/);
  a.execute();
  assert.equal(a.installations.size, initialCount);
  assert.deepEqual(p.layers, ["local"]);
  // The form opens on Local, the one configuration that still declares the plugin.
  a.openOperation("uninstall", p);
  assert.equal(a.target.local, true);
  a.target.local = false;
  assert.match(a.removalPlan().error, /declared in Local/);
  a.target.local = true;
  a.execute();
  assert.equal(a.installations.size, initialCount - 1);
  a.dispose();
});

test("marketplace removal cascades only within the selected scope", () => {
  const f = fixture(),
    a = f.app,
    m = a.markets[1],
    p = a.plugins[1];
  const otherMarket = { ...m, scope: "project" };
  a.markets.push(otherMarket);
  a.installations.set(`${a.pluginId(p)}:project`, { ...p, scope: "project" });
  a.openOperation("marketplace remove", m);
  a.target.scope = "project";
  const preview = a.removalPlan().lines.join("\n");
  assert.match(preview, /both Base and Local/);
  assert.match(preview, /no Keep data option/);
  a.execute();
  assert.ok(a.markets.includes(m));
  assert.ok(!a.markets.includes(otherMarket));
  assert.equal(a.installations.has(`${a.pluginId(p)}:user`), true);
  assert.equal(a.installations.has(`${a.pluginId(p)}:project`), false);
  assert.ok(a.selectedMarkets.has(m.name));
  a.dispose();
});

test("marketplace layer removal retains shared installations and rejects wrong configuration", () => {
  const f = fixture(),
    a = f.app,
    m = a.markets[1],
    p = a.installations.get("formatter@marketplace-01:user");
  const initialCount = a.installations.size;
  m.layers = ["base", "local"];
  p.layers = ["base", "local"];
  const onlyBase = { ...p, name: "base-only", layers: ["base"] };
  a.installations.set(`${a.pluginId(onlyBase)}:user`, onlyBase);
  a.openOperation("marketplace remove", m);
  const plan = a.removalPlan();
  assert.deepEqual(plan.removed, [onlyBase]);
  assert.deepEqual(plan.retained, [p]);
  a.execute();
  assert.deepEqual(m.layers, ["local"]);
  assert.deepEqual(p.layers, ["local"]);
  assert.equal(a.installations.size, initialCount);
  a.openOperation("marketplace remove", m);
  assert.equal(a.target.local, true);
  a.target.local = false;
  assert.match(a.removalPlan().error, /declared in Local/);
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.ok(a.markets.includes(m));
  a.dispose();
});

test("removing the final marketplace declaration returns to its list without stale scope counts", () => {
  const f = fixture(),
    a = f.app,
    m = a.markets[1],
    p = a.plugins[1];
  const initialCount = a.installations.size;
  a.markets.push({ ...m, scope: "project" });
  a.installations.set(`${a.pluginId(p)}:project`, { ...p, scope: "project" });
  a.switchTab(2);
  a.go("market", { market: m });
  // Only the plugin of this scope counts: the page names it once.
  assert.match(f.text(), /Installed:\s+formatter\n/);
  a.openOperation("marketplace remove", m);
  if (a.page !== "removal") a.go("removal", a.detail);
  a.render();
  f.key("right");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.equal(a.tab, 2);
  assert.equal(a.stack.length, 0);
  f.key("/");
  f.key("marketplace-01");
  f.key("enter");
  assert.match(f.text(), /marketplace-01.*project/);
  assert.equal(a.installations.size, initialCount);
  a.dispose();
});

test("marketplace autoupdate exposes one inverse action and refresh after toggling", () => {
  const f = fixture(),
    a = f.app,
    market = a.markets[0];
  a.go("market", { market });
  for (const enabled of [false, true]) {
    assert.equal(market.auto, enabled);
    const actions = a.items().filter((item) => /autoupdate/.test(a.text(item)));
    assert.equal(actions.length, 1);
    assert.equal(a.text(actions[0]), `${enabled ? "Disable" : "Enable"} autoupdate`);
    // One scope and one configuration declare it, so the action runs from its row.
    actions[0].run();
    assert.equal(market.auto, !enabled);
    assert.equal(a.page, "market");
    assert.match(
      a.messages[0].command,
      new RegExp(
        `marketplace ${enabled ? "noautoupdate" : "autoupdate"} community-tools --scope project`,
      ),
    );
  }
  a.dispose();
});

test("state actions follow the selected scope for both plugins and marketplaces", () => {
  const f = fixture(),
    a = f.app,
    market = a.markets[0],
    p = a.plugins[1];
  const userMarket = { ...market, scope: "user", auto: true };
  a.markets.push(userMarket);
  // A form on a record acts on that record: its scope is the record's, and so is its verb.
  a.openOperation("marketplace autoupdate", userMarket);
  if (a.page === "operation") a.execute();
  assert.equal(userMarket.auto, false);
  assert.equal(market.auto, false);
  assert.match(a.messages[0].command, /marketplace noautoupdate community-tools --scope user/);
  assert.equal(a.messages[0].text, "Disabled autoupdate for community-tools in User scope.");
  const twin = { ...p, scope: "project", installed: true, enabled: false };
  a.installations.set(`${a.pluginId(p)}:project`, twin);
  a.openOperation("disable", a.pluginView(twin, "project"));
  assert.ok(!a.items().some((item) => item.choice && /^Scope/.test(a.text(item))));
  if (a.page === "operation") a.execute();
  assert.equal(a.installations.get(`${a.pluginId(p)}:project`).enabled, true);
  assert.equal(a.installations.get(`${a.pluginId(p)}:user`).enabled, true);
  assert.match(a.messages[0].command, /enable formatter@marketplace-01 --scope project/);
  a.dispose();
});

test("bulk automatic update actions reflect all-off, mixed, all-on, and empty scopes", () => {
  const f = fixture(),
    a = f.app;
  a.go("market-bulk");
  const menu = a.items().filter((item) => /[Aa]utoupdate/.test(a.text(item)));
  assert.equal(menu.length, 1);
  menu[0].run();
  const labels = () =>
    a
      .items()
      .map((item) => a.text(item))
      .filter((label) => /^(Enable|Disable) autoupdate/.test(label));
  assert.deepEqual(labels(), ["Enable autoupdate (31)"]);
  assert.equal(a.text(a.items()[0]), "Scope: (x) All  ( ) Project  ( ) User");
  a.items()[0].shift(-1);
  assert.deepEqual(labels(), ["Enable autoupdate (15)"]);
  a.markets.find((m) => m.scope === "user").auto = true;
  assert.deepEqual(labels(), ["Enable autoupdate (14)", "Disable autoupdate (1)"]);
  a.items()
    .find((item) => a.text(item).startsWith("Enable autoupdate"))
    .run();
  assert.ok(a.markets.filter((m) => m.scope === "user").every((m) => m.auto));
  assert.ok(a.markets.filter((m) => m.scope === "project").every((m) => !m.auto));
  a.items()
    .find((item) => /Autoupdate/.test(a.text(item)))
    .run();
  assert.equal(a.target.scope, undefined);
  a.items()[0].pick("user");
  assert.deepEqual(labels(), ["Disable autoupdate (15)"]);
  a.target.scope = "project";
  assert.deepEqual(labels(), ["Enable autoupdate (16)"]);
  a.items()[0].pick("all");
  assert.deepEqual(labels(), ["Enable autoupdate (16)", "Disable autoupdate (15)"]);
  a.items()[0].pick("project");
  a.markets = a.markets.filter((m) => m.scope !== "project");
  assert.deepEqual(labels(), []);
  assert.ok(a.items().some((item) => a.text(item) === "No marketplaces in this scope"));
  a.dispose();
});

test("marketplace selection actions skip no-ops", () => {
  const f = fixture(),
    a = f.app;
  a.go("filters");
  // Both rows keep their places. The one that would change nothing is dim and takes no cursor.
  const inert = (label) => a.items().find((item) => a.text(item) === label).readOnly;
  assert.ok(inert("Select all marketplaces"));
  assert.ok(!inert("Clear marketplace selection"));
  a.selectedMarkets.delete(a.markets[0].name);
  assert.ok(!inert("Select all marketplaces"));
  assert.ok(!inert("Clear marketplace selection"));
  a.selectedMarkets.clear();
  assert.ok(!inert("Select all marketplaces"));
  assert.ok(inert("Clear marketplace selection"));
  a.dispose();
});

test("Autoapply shows four independent values and the winning setting", () => {
  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows);
    const a = f.app;
    f.tab(6);
    f.key("enter");
    assert.match(
      f.text(),
      /Scope +Base +Local\s+User +❯ Inherit +Inherit\s+Project +Inherit +Inherit/,
    );
    assert.match(f.text(), /Effective: Off · default/);
    assert.match(f.text(), /↑ ↓ scope · ← → column · Space\/Enter change/);
    assert.ok(a.render().every((line) => visibleWidth(line) <= columns));
    f.key(" ");
    assert.equal(a.messages[0].command, "/claude:plugin autoapply on --scope user");
    assert.match(f.text(), /Effective: On · \[user\] Base/);
    f.key("right");
    assert.equal(a.messages.length, 1);
    f.key("enter");
    f.key(" ");
    assert.equal(a.messages[0].command, "/claude:plugin autoapply off --scope user --local");
    assert.match(f.text(), /User +On +❯ Off/);
    assert.match(f.text(), /Effective: Off · \[user\] Local/);
    f.key("down");
    f.key("left");
    f.key(" ");
    assert.match(f.text(), /Project +❯ On +Inherit/);
    assert.match(f.text(), /Effective: On · \[project\] Base/);
    f.key("right");
    f.key(" ");
    f.key(" ");
    assert.equal(a.messages[0].command, "/claude:plugin autoapply off --scope project --local");
    assert.match(f.text(), /Effective: Off · \[project\] Local/);
    f.key(" ");
    assert.deepEqual(a.autoapply, {
      "user:false": true,
      "user:true": false,
      "project:false": true,
    });
    assert.equal(a.messages[0].command, "");
    assert.equal(a.messages[0].scope, "project");
    assert.match(f.text(), /Project +On +❯ Inherit/);
    assert.match(f.text(), /Effective: On · \[project\] Base/);
    f.key("escape");
    assert.equal(a.page, "root");
    assert.match(f.text(), /Effective: On · \[project\] Base/);
    a.dispose();
  }
});

test("Autoapply can restore the default and keep focus across help and resize", () => {
  const f = fixture();
  const a = f.app;
  f.tab(6);
  for (const k of ["enter", "right", "down", " ", "?", "escape"]) f.key(k);
  f.size.columns = 60;
  f.size.rows = 20;
  assert.match(f.text(), /Project +Inherit +❯ On/);
  f.key("enter");
  f.key("enter");
  assert.deepEqual(a.autoapply, {});
  assert.match(f.text(), /Effective: Off · default/);
  assert.equal(a.messages.length, 3);
  a.dispose();
});

test("a click changes exactly the Autoapply cell under the pointer", () => {
  const f = fixture("mixed", 60, 20);
  const a = f.app;
  f.tab(6);
  f.key("enter");
  const heading = f.text().split("\n")[rowOf(f, "Scope")];
  const base = heading.indexOf("Base");
  const local = heading.indexOf("Local");
  const project = rowOf(f, "Project ");
  const user = rowOf(f, "User ");
  click(f, local, project);
  assert.match(f.text(), /Project +Inherit +❯ On/);
  assert.deepEqual(a.autoapply, { "project:true": true });
  click(f, base, user);
  assert.match(f.text(), /User +❯ On +Inherit/);
  click(f, local, user);
  click(f, base, project);
  assert.deepEqual(a.autoapply, {
    "user:false": true,
    "user:true": true,
    "project:false": true,
    "project:true": true,
  });
  click(f, base, user);
  assert.equal(
    a.messages[0].text,
    "Turned Autoapply off in User scope (Base). Project scope Local keeps it on.",
  );
  assert.equal(a.messages[0].error, false);
  click(f, 5, user);
  assert.equal(a.messages.length, 5);
  f.key(" ");
  assert.ok(!("user:false" in a.autoapply));
  assert.equal(a.messages[0].command, "");
  a.dispose();
});

test("root views use tabs as headings and keep feedback above navigation", () => {
  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows),
      a = f.app;
    for (const [tab, name] of [
      "Browse",
      "Installed",
      "Marketplaces",
      "Pending",
      "Messages",
      "Settings",
    ].entries()) {
      a.switchTab(tab);
      a.notify("Layout feedback");
      a.reloadScopes.add("project");
      const lines = f.text().split("\n");
      assert.equal(lines.length, rows);
      assert.ok(lines.every((line) => visibleWidth(line) <= columns));
      const menuEnd = Math.max(...a.hits.slice(0, 6).map((hit) => hit.y)) + 1;
      assert.equal(lines.slice(menuEnd).filter((line) => line.trim() === name).length, 0);
      const feedback = lines.findIndex((line) => line.includes("Layout feedback"));
      const navigation = lines.findIndex((line) => line.includes("Reload now ^R"));
      assert.ok(feedback >= 0 && feedback < navigation);
      assert.match(lines.at(-1), /Esc close/);
      if (tab < 3) {
        assert.match(f.text(), /⌕ Search (plugins|installed plugins|marketplaces)…/);
        assert.doesNotMatch(f.text(), /type \/ to search/);
        assert.equal((f.text().match(/type to search/g) || []).length, 1);
      }
    }
    a.dispose();
  }
});

test("plugin summaries stay one line and align with names across every status", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  showEveryStatus(a);
  const lines = f.text().split("\n");
  for (let index = 0; index < 4; index++) {
    const p = a.plugins[index],
      title = lines[a.listTop + index * 2],
      description = lines[a.listTop + index * 2 + 1];
    assert.ok(title.includes(p.name));
    assert.equal(title.indexOf(p.name), 10);
    assert.equal(description.search(/\S/), 10);
    assert.match(title, /\[(project|user)\]/);
  }
  assert.equal(a.capacity, Math.floor(a.listHeight / 2));
  assert.ok(lines[a.listTop + 1].endsWith("│") || lines[a.listTop + 1].endsWith("┃"));
  a.switchTab(1);
  assert.match(f.text(), /● formatter.*\[user\]/);
  a.dispose();
});

test("wrapped choices do not insert blank rows between short actions", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  a.openOperation("uninstall", a.plugins[1]);
  const lines = f.text().split("\n");
  const keep = lines.findIndex((line) => line.includes("Keep data"));
  const prune = lines.findIndex((line) => line.includes("Prune unused dependencies"));
  assert.equal(prune, keep + 1);
  a.go("plugin", { plugin: a.plugins[0] });
  a.reloadScopes.add("project");
  a.notify("Completed");
  a.render();
  assert.ok(a.listHeight >= a.activeItems.length);
  assert.match(f.text(), /Info/);
  a.dispose();
});

test("message and marketplace full text remain reachable from useful actions", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  const text = Array.from({ length: 30 }, (_, i) => `Message line ${i}`).join("\n");
  a.notify(text, false, "/claude:plugin update --scope project");
  a.go("message", { message: a.messages[0] });
  f.key("end");
  assert.match(f.text(), /Message line 29/);
  f.key("escape");
  const market = a.markets[0];
  market.source = "/" + "long-path/".repeat(20) + "source-end";
  a.go("market", { market });
  a.items()
    .find((item) => a.text(item) === "Info")
    .run();
  f.key("end");
  // A path without spaces breaks at the row end, so join the rows before the check.
  assert.match(f.text().replace(/\s+/g, ""), /source-end/);
  a.dispose();
});

test("source actions omit local and cached pinned sources but retain meaningful refresh", () => {
  const f = fixture(),
    a = f.app;
  const labels = () => a.items().map((item) => a.text(item));
  a.go("plugin", { plugin: a.plugins[0] });
  assert.ok(!labels().some((label) => /^Fetch/.test(label)));
  const remote = a.plugins[2];
  a.go("plugin", { plugin: remote });
  assert.ok(labels().includes("Fetch"));
  // One scope holds the source, so Fetch runs from the plugin's page.
  a.items()
    .find((item) => a.text(item) === "Fetch")
    .run();
  assert.equal(a.page, "plugin");
  assert.equal(remote.remote, false);
  assert.ok(labels().includes("Fetch"));
  a.detail.plugin.pinned = true;
  assert.ok(!labels().some((label) => /^Fetch/.test(label)));
  a.go("market", { market: a.markets[0] });
  assert.ok(!labels().some((label) => /^Fetch/.test(label)));
  for (const plugin of a.plugins.filter((p) => p.sourceType === "git")) {
    plugin.remote = false;
    plugin.pinned = true;
  }
  a.go("bulk");
  assert.ok(!labels().some((label) => /^Fetch/.test(label)));
  a.dispose();
});

test("source actions use only the selected marketplace and scope", () => {
  const f = fixture(),
    a = f.app,
    warm = a.plugins[1];
  warm.sourceType = "git";
  // Only User holds a source of this marketplace, so the fetch runs there, with no form.
  a.openOperation("fetch", a.markets[1]);
  assert.equal(a.page, "root");
  assert.equal(a.messages[0].text, "Fetched 1 plugin of marketplace-01.");
  assert.match(a.messages[0].command, /fetch @marketplace-01 --scope user/);
  assert.equal(a.plugins[2].remote, true);
  // A scope with nothing to fetch says so and offers no action.
  a.go("operation", { operation: "fetch", subject: a.markets[1] });
  a.target.scope = "project";
  assert.ok(a.items().some((item) => a.text(item) === "No sources need fetching in this scope"));
  assert.ok(!a.items().some((item) => /^Fetch$/.test(a.text(item))));
  a.execute();
  assert.equal(a.messages[0].error, true);
  a.back();
  // Leave only Project with sources to fetch.
  for (const plugin of a.plugins.filter((p) => p.scope === "user")) {
    plugin.sourceType = "path";
    plugin.remote = false;
  }
  a.target.scope = "user";
  a.go("bulk");
  assert.ok(a.items().some((item) => a.text(item) === "Fetch plugins"));
  a.openOperation("fetch");
  assert.equal(a.target.scope, undefined);
  assert.ok(a.items().find((item) => a.text(item) === "User").readOnly);
  assert.match(a.header(), /^Fetch/);
  a.render();
  f.key("end");
  assert.equal(a.text(a.activeItems[a.cursor]), "Project");
  f.key("home");
  f.key("enter");
  assert.equal(a.messages[0].command, "/claude:plugin fetch");
  assert.equal(a.plugins[2].remote, false);
  assert.match(a.messages[0].text, /^Fetched \d+ plugins?\.$/);
  a.dispose();
});

test("logo stays in the header across tabs and body content", () => {
  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows),
      a = f.app;
    const check = (expected) => {
      const lines = f.text().split("\n");
      const header = lines.slice(0, 3).map((line, row) => line.includes(a.logo[row]));
      // Whole or absent: 80 columns hold every tab and so have no room for it.
      assert.deepEqual(header, Array(3).fill(columns !== 80));
      assert.ok(lines.slice(3).every((line) => a.logo.every((row) => !line.includes(row))));
      if (expected) assert.deepEqual(header, expected);
      assert.ok(a.listTop >= 3);
      return header;
    };
    for (let tab = 0; tab < 6; tab++) {
      a.switchTab(tab);
      const header = check();
      if (columns >= 100) assert.deepEqual(header, [true, true, true]);
      a.go("plugin", { plugin: a.plugins[0] });
      check(header);
      a.items()
        .find((item) => a.text(item) === "Info")
        .run();
      check(header);
      a.openOperation("uninstall", a.plugins[0]);
      check(header);
    }
    a.dispose();
  }
});

test("Info combines full metadata and components without a second reader or implicit fetch", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  for (const plugin of [a.plugins[0], a.plugins[1], a.plugins[2]]) {
    a.go("plugin", { plugin });
    const info = a.items().filter((item) => a.text(item) === "Info");
    assert.equal(info.length, 1);
    assert.ok(!a.items().some((item) => /Read full|Components and support/.test(a.text(item))));
    const remote = plugin.remote;
    info[0].run();
    assert.equal(a.header(), "Info");
    assert.ok(a.detail.paragraphs.includes(plugin.description));
    assert.ok(a.detail.paragraphs.some((line) => line.includes(a.pluginId(plugin))));
    if (remote)
      assert.ok(a.detail.paragraphs.includes("Compatibility unknown until the source is fetched."));
    else assert.ok(a.detail.paragraphs.includes("Skills · supported"));
    assert.equal(plugin.remote, remote);
    assert.equal(a.messages.length, 0);
    assert.ok(a.items().every((item) => item.readOnly));
    f.key("escape");
    assert.equal(a.page, "plugin");
  }
  a.dispose();
});

test("message selection opens the complete text and keeps recovery actions reachable", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  a.openOperation("update", a.plugins[1]);
  a.failNext = true;
  a.execute();
  const message = a.messages[0];
  message.text = Array.from({ length: 35 }, (_, i) => `Failure detail ${i}`).join("\n");
  a.switchTab(4);
  a.rootItems()[0].run();
  assert.equal(a.page, "message");
  assert.match(f.text(), /Failure detail 0/);
  assert.doesNotMatch(f.text().split("\n").at(-2), /Enter select/);
  f.key("down");
  assert.equal(a.offset, 1);
  f.key("up");
  assert.equal(a.offset, 0);
  assert.ok(!a.items().some((item) => a.text(item) === "Read full message"));
  let seen = "";
  for (let page = 0; page < 40; page++) {
    seen += f.text();
    if (a.offset === a.maxOffset) break;
    f.key("next");
  }
  for (let i = 0; i < 35; i++) assert.ok(seen.includes(`Failure detail ${i}`));
  assert.match(seen, /Retry/);
  assert.match(seen, /Dismiss message/);
  f.key("home");
  for (let step = 0; step < 50 && a.text(a.activeItems[a.cursor]) !== "Retry"; step++) {
    f.key("down");
  }
  assert.equal(a.text(a.activeItems[a.cursor]), "Retry");
  assert.match(f.text(), /❯ Retry/);
  f.key("enter");
  assert.equal(a.messages[0].error, false);
  a.dispose();
});

test("Left, Right and Tab switch tabs only on a root page", () => {
  const f = fixture(),
    a = f.app;
  f.tab(3);
  assert.equal(a.tab, 2);
  f.key("right");
  assert.equal(a.tab, 3);
  f.tab(1);
  a.openOperation("install", a.plugins[9]);
  a.render();
  // The form opens on its action. Partial is two rows above it.
  assert.equal(a.text(a.activeItems[a.cursor]), "Install");
  f.key("up");
  f.key("up");
  assert.match(a.text(a.activeItems[a.cursor]), /Partial/);
  f.key("left");
  f.key("right");
  f.tab(4);
  assert.equal(a.page, "operation");
  assert.equal(a.tab, 0);
  assert.doesNotMatch(f.text(), /tabs/);
  f.key("up");
  f.key("up");
  f.key("left");
  assert.equal(a.target.scope, "project");
  a.dispose();
});

test("plugin rows carry the status word of the list command beside the glyph", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  showEveryStatus(a);
  const screen = f.text();
  assert.match(screen, /⊖ review-kit \(partially-available\)  @community-tools/);
  assert.match(screen, /● formatter \(installed\)/);
  assert.match(screen, /◌ research-tools \(remote\)/);
  assert.match(screen, /⊘ language-tools \(unavailable\)/);
  assert.match(screen, /○ tool-06 \(available\)/);
  f.tab(2);
  f.key(" ");
  assert.match(f.text(), /◍ formatter \(disabled\)/);
  a.dispose();
});

test("an empty list names what is empty and the next action", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  assert.match(f.text(), /No marketplaces\. Run Bootstrap, or add one in Marketplaces\./);
  // A list with nothing in it has no scope to choose and nothing to search.
  assert.doesNotMatch(f.text(), /Scope \^S|⌕/);
  a.switchTab(1);
  assert.match(f.text(), /No plugins installed\. Install one from Browse\./);
  a.switchTab(2);
  assert.match(f.text(), /No marketplaces\. Add one or run Bootstrap\./);
  a.switchTab(4);
  assert.match(f.text(), /No messages\. Operation results appear here\./);
  assert.doesNotMatch(f.text(), /No matching items|yet/);
  a.dispose();
  const g = fixture("mixed", 80, 24);
  g.key("/");
  g.key("zzzz");
  g.key("enter");
  assert.match(g.text(), /No plugins match “zzzz”\. Esc clears the search\./);
  g.key("escape");
  g.app.statusFilters.add("installed");
  assert.match(g.text(), /Filters \(1\)/);
  g.app.selectedMarkets.clear();
  g.app.scopes.Browse = "project";
  assert.match(g.text(), /Filters \(2\)/);
  assert.match(g.text(), /No plugins match the filters in Project scope\. Ctrl\+F changes them\./);
  g.app.dispose();
});

test("an error stays through input and names its cause; feedback never moves the list", () => {
  const f = fixture("failure", 80, 24),
    a = f.app;
  a.openOperation("install", a.plugins[6]);
  a.render();
  const height = a.listHeight,
    top = a.listTop;
  f.key("end");
  f.key("enter");
  assert.match(f.text(), /⊘ Install failed for tool-06: source unreachable\. See Messages\./);
  assert.match(f.text(), /Messages \(1\)/);
  f.key("up");
  f.key("down");
  assert.match(f.text(), /⊘ Install failed/);
  assert.equal(a.listHeight, height);
  assert.equal(a.listTop, top);
  f.key("escape");
  assert.equal(a.notice, null);
  a.reloadScopes.add("user");
  a.notify("Completed");
  a.render();
  assert.match(f.text(), /Reload now \^R/);
  a.dispose();
});

test("a page opens on its first action when one is on the first screen", () => {
  const f = fixture("failure", 80, 24),
    a = f.app;
  a.openOperation("install", a.plugins[6]);
  a.execute();
  f.key("escape");
  f.tab(5);
  f.key("enter");
  assert.equal(a.page, "message");
  assert.match(f.text(), /❯ Open plugin/);
  assert.match(f.text().split("\n").at(-2), /Enter select/);
  f.key("down");
  assert.match(f.text(), /❯ Retry/);
  f.key("up");
  f.key("up");
  assert.match(f.text(), /❯ Open plugin/);
  a.dispose();
});

test("up from the list reaches the search field and nothing above it", () => {
  const f = fixture(),
    a = f.app;
  f.key("up");
  assert.equal(a.editing, "query");
  f.key("up");
  assert.equal(a.editing, "query");
  f.key("down");
  assert.equal(a.focus, -1);
  assert.equal(a.cursor, 0);
  // A tab with no search field has nothing above its list.
  f.tab(4);
  f.key("up");
  assert.equal(a.focus, -1);
  assert.equal(a.editing, null);
  a.dispose();
});

test("each control above a list has a Ctrl key, shown on the control", () => {
  const f = fixture(),
    a = f.app;
  assert.match(f.text(), /Scope \^S: \(x\) All .* Filters \^F +Bootstrap \^B/);
  assert.doesNotMatch(f.text().split("\n").slice(-2).join(" "), /filters|controls/);
  // From any row of the list, with no trip to its top.
  for (let i = 0; i < 9; i++) f.key("down");
  const before = a.activeItems[a.cursor].id;
  f.key("scope");
  assert.equal(a.scopes.Browse, "project");
  // The cursor stays on its plugin while the new scope lists it (TUI-S46).
  const kept = a.activeItems.findIndex((item) => item.id === before);
  assert.equal(a.cursor, Math.max(0, kept));
  assert.equal(a.focus, -1);
  f.key("scope");
  f.key("scope");
  assert.equal(a.scopes.Browse, "all");
  f.key("down");
  f.key("filters");
  assert.equal(a.page, "filters");
  f.key("escape");
  f.key("bootstrap");
  assert.equal(a.page, "operation");
  assert.equal(a.detail.operation, "bootstrap");
  f.key("escape");
  // The keys are not characters, so they work from the search field and type nothing.
  for (const c of "tool") f.key(c);
  f.key("scope");
  assert.equal(a.editing, "query");
  assert.equal(a.query, "tool");
  assert.equal(a.scopes.Browse, "project");
  f.key("filters");
  assert.equal(a.page, "filters");
  f.key("escape");
  // Every letter searches: `f` opens nothing.
  a.query = "";
  f.key("escape");
  f.key("f");
  assert.equal(a.page, "root");
  assert.equal(a.query, "f");
  f.key("escape");
  f.key("escape");
  // A key works only where its control is shown.
  f.tab(2);
  assert.match(f.text(), /Actions \^A/);
  f.key("filters");
  assert.equal(a.page, "root");
  f.key("actions");
  assert.equal(a.page, "bulk");
  f.key("escape");
  f.tab(3);
  assert.match(f.text(), /Add marketplace \^N +Actions \^A/);
  f.key("actions");
  assert.equal(a.page, "market-bulk");
  f.key("escape");
  f.key("add");
  assert.equal(a.page, "add");
  assert.equal(a.editing, "source");
  // On a form the keys do nothing.
  f.key("bootstrap");
  assert.equal(a.page, "add");
  assert.equal(a.source, "");
  a.dispose();
  const m = fixture("messages"),
    b = m.app;
  m.tab(5);
  assert.match(m.text(), /Clear messages \^L/);
  // Clearing the history is a confirmation, with Cancel marked (TUI-S38).
  m.key("clear");
  assert.equal(b.page, "removal");
  assert.match(m.text(), /‹ Clear all messages\?\n/);
  assert.match(m.text(), /Delete all 105 messages of the history\./);
  m.key("enter");
  assert.equal(b.page, "root");
  assert.equal(b.messages.length, 105);
  m.key("clear");
  m.key("right");
  m.key("enter");
  assert.equal(b.messages.length, 0);
  assert.match(m.text(), /No messages\. Operation results appear here\./);
  b.dispose();
});

test("with no marketplace Enter runs the first control and the arrows still switch tabs", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  assert.match(f.text(), /❯ Bootstrap \^B/);
  assert.match(f.text().split("\n").at(-1), /tabs/);
  f.key("right");
  f.key("right");
  assert.equal(a.tab, 2);
  assert.match(f.text(), /❯ Add marketplace \^N/);
  f.key("enter");
  assert.equal(a.page, "add");
  a.dispose();
});

test("narrow tabs collapse to the current tab; the logo is whole or absent", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  assert.match(f.text(), /Plugins {2}‹ Browse 1\/6 ›/);
  assert.match(f.text().split("\n").at(-1), /←→ tabs/);
  f.key("right");
  assert.match(f.text(), /‹ Installed 2\/6 ›/);
  a.notify("Completed");
  assert.match(f.text(), /‹ Installed 2\/6 › {2}Messages \(1\)/);
  const next = a.hits.find((hit) => hit.y === 1 && hit.x > 11);
  f.key(`\x1b[<0;${next.x + 1};2M`);
  f.key(`\x1b[<0;${next.x + 1};2m`);
  assert.equal(a.tab, 2);
  for (let columns = 60; columns <= 120; columns++) {
    f.size.columns = columns;
    const header = f
      .text()
      .split("\n")
      .slice(0, 3)
      .map((line, row) => line.includes(a.logo[row]));
    assert.ok(
      header.every((shown) => shown === header[0]),
      `torn logo at ${columns} columns`,
    );
  }
  a.dispose();
});

test("radio options take one row each when they do not fit on one row", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  a.openOperation("install", a.plugins[9]);
  const lines = f.text().split("\n");
  const first = lines.findIndex((line) => line.includes("Scope: ( ) Project (this repository)"));
  assert.ok(first >= 0);
  assert.match(lines[first + 1], /^\s+\(x\) User \(all projects\)\s*$/);
  assert.equal(lines[first].indexOf("( )"), lines[first + 1].indexOf("(x)"));
  a.dispose();
});

test("marketplace search ignores case", () => {
  const f = fixture(),
    a = f.app;
  a.switchTab(2);
  f.key("/");
  f.key("COMMUNITY");
  f.key("enter");
  assert.equal(a.activeItems.length, 1);
  assert.match(f.text(), /community-tools \[project\]/);
  a.dispose();
});

test("NO_COLOR removes every color and keeps the selection marker", async () => {
  const { ansiPalette } = await import("./terminal.mjs");
  const size = { columns: 80, rows: 24 };
  const render = (env) => {
    const app = new BrowserPrototype(undefined, undefined, () => size, "mixed", ansiPalette(env));
    const screen = app.render().join("\n");
    app.dispose();
    return screen;
  };
  const screen = render({ NO_COLOR: "1" });
  assert.doesNotMatch(screen, /\x1b\[[34]8[;\d]*m/);
  assert.match(stripTerminalSequences(screen), /❯ \[ \] ⊖ review-kit/);
  assert.match(render({}), /\x1b\[38[;\d]*m/);
});

test("the resize prompt blocks hidden actions and Escape closes from any page", () => {
  const f = fixture();
  f.key("right");
  f.size.columns = 59;
  assert.match(f.text(), /Escape closes/);
  f.key(" ");
  f.key("enter");
  assert.equal(f.app.messages.length, 0);
  assert.equal(f.app.page, "root");
  f.size.columns = 60;
  assert.match(f.text(), /formatter/);
  f.key("enter");
  assert.equal(f.app.page, "plugin");
  f.size.rows = 19;
  assert.match(f.text(), /Escape closes/);
  f.key("escape");
  assert.ok(f.closed());
});

test("editing moves and deletes whole characters in a search and a source", () => {
  for (const field of ["query", "source"]) {
    const f = fixture("mixed", 60, 20);
    if (field === "source") {
      f.tab(3);
      f.key("add");
    } else f.key("/");
    f.key("e\u0301👩‍💻市");
    f.key("left");
    f.key("left");
    assert.match(f.app.render().join("\n"), /\x1b\[7m👩‍💻\x1b\[0m/);
    f.key("\x1b[3~");
    assert.equal(f.app[field], "e\u0301市");
    f.key("\x7f");
    assert.equal(f.app[field], "市");
    f.key("🎉");
    f.key("home");
    f.key("right");
    f.key("\x7f");
    assert.equal(f.app[field], "市");
    f.app.dispose();
  }
});

test("long fields scroll with the caret and leave the form controls visible", () => {
  for (const field of ["query", "source"]) {
    const f = fixture("mixed", 60, 20);
    if (field === "source") {
      f.tab(3);
      f.key("add");
    } else f.key("/");
    const value = "start/" + "長い/".repeat(160) + "tail";
    f.key("\x1b[200~" + value + "\x1b[201~");
    assert.equal(f.app[field], value);
    assert.match(f.text(), /….*tail/);
    assert.match(f.app.render().join("\n"), /\x1b\[7m \x1b\[0m/);
    f.key("home");
    assert.match(f.text(), /start\/.*…/);
    f.key("end");
    assert.match(f.text(), /….*tail/);
    if (field === "source") {
      f.key("down");
      assert.match(f.text(), /❯ Scope:/);
      assert.match(f.text(), /Configuration:/);
    }
    f.app.dispose();
  }
});

test("the search field shows a caret while it has the keyboard", () => {
  const f = fixture(),
    a = f.app;
  const row = () => a.render().find((line) => line.includes("⌕"));
  assert.doesNotMatch(stripTerminalSequences(row()), /❯/);
  f.key("/");
  f.key("re");
  assert.match(stripTerminalSequences(row()), /❯ ⌕ re $/);
  assert.match(row(), /\x1b\[7m \x1b\[0m/);
  a.dispose();
});

test("help keeps each key with its meaning and lists the action keys", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  f.key("?");
  let seen = "";
  for (let page = 0; page < 20; page++) {
    seen += f.text() + "\n";
    if (a.offset === a.maxOffset) break;
    f.key("next");
  }
  for (const entry of [
    "Ctrl+S next scope",
    "Ctrl+F filters",
    "Ctrl+B Bootstrap",
    "i install the Browse selection",
    "Ctrl+R reload after changes",
    "Ctrl+C close",
    "← → or Tab tabs",
    "type or / search",
  ])
    assert.ok(
      seen.split("\n").some((line) => line.includes(entry)),
      `Missing: ${entry}`,
    );
  a.dispose();
});

test("Browse hides installed and unavailable plugins until their filters are on", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const names = () => a.activeItems.map((item) => item.emphasis);
  assert.ok(!names().includes("formatter"));
  assert.ok(names().includes("review-kit"));
  assert.ok(!names().includes("language-tools"));
  assert.ok(
    a.activeItems.every(
      (item) => !/\((installed|disabled|upgradable|unavailable)/.test(a.text(item)),
    ),
  );
  assert.ok(a.activeItems.every((item) => /^\[ \] /.test(a.text(item))));
  assert.doesNotMatch(f.text(), /Filters \(/);
  f.key("/");
  f.key("formatter");
  f.key("enter");
  assert.match(f.text(), /No plugins match “formatter”/);
  f.key("escape");
  f.key("filters");
  // The page shows what Browse shows: the three statuses of a plugin to add are on.
  const boxes = Object.fromEntries(
    [...f.text().matchAll(/\[([x ])\] (Installed|Available|Unavailable|Partial|Remote)\s/g)].map(
      (match) => [match[2], match[1]],
    ),
  );
  assert.deepEqual(boxes, {
    Installed: " ",
    Available: "x",
    Unavailable: " ",
    Partial: "x",
    Remote: "x",
  });
  assert.doesNotMatch(f.text(), /hidden unless selected/);
  f.key(" ");
  f.key("escape");
  assert.match(f.text(), /Filters \(1\)/);
  assert.ok(names().includes("formatter"));
  assert.match(f.text(), /    ● formatter \(installed\)/);
  assert.ok(!names().includes("language-tools"));
  a.statusFilters.add("unavailable");
  a.render();
  assert.match(f.text(), /Filters \(2\)/);
  assert.match(f.text(), /    ⊘ language-tools \(unavailable\)/);
  a.statusFilters = new Set(["available", "partial", "remote"]);
  a.openOperation("install", a.plugins[6]);
  a.execute();
  a.render();
  assert.equal(a.page, "root");
  assert.ok(!names().includes(a.plugins[6].name));
  f.tab(2);
  assert.ok(names().includes(a.plugins[6].name));
  a.dispose();
});

test("Tab and Shift+Tab switch tabs on a root page and do nothing on a nested page", () => {
  const f = fixture(),
    a = f.app;
  f.key("\t");
  assert.equal(a.tab, 1);
  f.key("\x1b[Z");
  f.key("\x1b[Z");
  assert.equal(a.tab, 5);
  f.key("\t");
  assert.equal(a.tab, 0);
  f.key("enter");
  assert.equal(a.page, "plugin");
  f.key("\t");
  assert.equal(a.page, "plugin");
  assert.equal(a.tab, 0);
  a.dispose();
});

test("a typed character starts a search, and the action keys keep their meaning", () => {
  const f = fixture(),
    a = f.app;
  for (const c of "tool-1") f.key(c);
  assert.equal(a.editing, "query");
  assert.equal(a.query, "tool-1");
  assert.equal(a.tab, 0);
  f.key("enter");
  assert.ok(a.activeItems.length > 1);
  assert.ok(a.activeItems.every((item) => a.text(item).includes("tool-1")));
  // Space selects a row, and `i` then installs the selection instead of typing.
  f.key(" ");
  f.key("i");
  assert.equal(a.page, "operation");
  assert.equal(a.queries.Browse, "tool-1");
  f.key("escape");
  // Filters has a search field too, so a typed character searches its marketplaces.
  f.key("filters");
  assert.equal(a.page, "filters");
  f.key("x");
  assert.equal(a.marketQuery, "x");
  assert.equal(a.editing, "marketQuery");
  a.dispose();
});

test("a search field moves its caret, types `?`, and offers no help key", () => {
  const f = fixture(),
    a = f.app;
  for (const c of "to") f.key(c);
  f.key("left");
  f.key("X");
  assert.equal(a.query, "tXo");
  f.key("home");
  f.key("?");
  f.key("end");
  f.key("\x7f");
  assert.equal(a.query, "?tX");
  assert.equal(a.page, "root");
  assert.equal(a.tab, 0);
  assert.doesNotMatch(f.text().split("\n").at(-1), /help/);
  f.key("enter");
  assert.match(f.text().split("\n").at(-1), /\? help/);
  a.dispose();
});

test("Add marketplace opens on its source field, and Enter adds the typed source", () => {
  const f = fixture("mixed", 80, 24),
    a = f.app;
  f.tab(3);
  f.key("add");
  assert.equal(a.page, "add");
  assert.equal(a.editing, "source");
  assert.doesNotMatch(f.text().split("\n").at(-1), /help/);
  // Escape leaves an empty form at once.
  f.key("escape");
  assert.equal(a.page, "root");
  f.key("add");
  for (const c of "acme/tools?") f.key(c);
  assert.equal(a.source, "acme/tools?");
  f.key("\x7f");
  // Down leaves the field for the options, and a character typed on the row edits it again.
  f.key("down");
  assert.equal(a.editing, null);
  assert.equal(a.cursor, 1);
  f.key("up");
  f.key("2");
  assert.equal(a.source, "acme/tools2");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.ok(a.markets.some((m) => m.name === "tools2" && m.scope === "user"));
  assert.match(f.text(), /Added marketplace tools2\./);
  // The new marketplace takes the cursor, wherever its name puts it in the list.
  assert.match(f.text(), /❯ tools2 \[user\]/);
  // A second add of the same source in the same configuration changes nothing, with no error.
  f.key("add");
  for (const c of "acme/tools2") f.key(c);
  f.key("enter");
  assert.equal(a.page, "root");
  assert.match(f.text(), /✓ Marketplace tools2 is already added in User scope\./);
  assert.equal(a.markets.filter((m) => m.name === "tools2").length, 1);
  // The other configuration of the scope may declare it too (LAYER-01).
  a.openOperation("marketplace add", "acme/tools2");
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].text, "Declared marketplace tools2 in Local.");
  const added = a.markets.find((m) => m.name === "tools2");
  assert.deepEqual(a.layers(added), ["base", "local"]);
  assert.equal(a.markets.filter((m) => m.name === "tools2").length, 1);
  // Another source under the same name is refused.
  a.openOperation("marketplace add", "other/tools2");
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.messages[0].text, "Another marketplace named tools2 is added in User scope.");
  // A removal from one configuration says that the other still declares it.
  a.openOperation("marketplace remove", added);
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(
    a.messages[0].text,
    "Removed marketplace tools2 from Local. Base still declares it.",
  );
  assert.deepEqual(a.layers(added), ["base"]);
  a.dispose();
});

test("an empty Marketplaces view puts the keyboard on Add marketplace", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  f.tab(3);
  assert.match(f.text(), /No marketplaces\. Add one or run Bootstrap\./);
  assert.match(f.text(), /❯ Add marketplace/);
  f.key("enter");
  assert.equal(a.page, "add");
  f.key("escape");
  f.tab(1);
  assert.match(f.text(), /❯ Bootstrap/);
  a.dispose();
});

test("marketplace rows and details count available and installed plugins", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(3);
  const lines = f.text().split("\n");
  assert.match(lines[a.listTop], /community-tools \[project\]/);
  assert.match(lines[a.listTop + 1], /1 available -- example\/team-0/);
  assert.match(lines[a.listTop + 3], /1 available • 1 installed -- example\/team-1/);
  f.key("down");
  f.key("enter");
  assert.match(f.text(), /Available:\s+1 plugin\n.*Installed:\s+formatter\n.*Autoupdate:\s+off\n/);
  a.dispose();
});

test("a plugin page is titled with its name and wraps the description into free rows", () => {
  const wide = fixture("mixed", 100, 32);
  wide.key("enter");
  let text = wide.text();
  assert.match(text, /‹ review-kit\n/);
  // One field on each row, in the order of Claude Code, with the values in one column.
  assert.match(
    text,
    /Status: {7}⊖ partially available\n.*Marketplace: {2}community-tools\n.*Version: {6}unknown\n/,
  );
  // A plugin that is not installed has no scope yet.
  assert.doesNotMatch(text, /Scope:/);
  assert.match(text, /cannot run through this plugin\s+adapter\./);
  assert.match(text, /Components: Skills, Agents · unsupported: lspServers/);
  wide.app.dispose();
  const narrow = fixture("mixed", 60, 20),
    a = narrow.app;
  narrow.key("enter");
  text = narrow.text();
  // The actions keep their rows, and a cut description shows.
  assert.match(text, /Review changes with skills and agents\./);
  assert.match(text, /…\n/);
  assert.ok(a.listHeight >= a.activeItems.length);
  assert.match(text, /❯ Install/);
  a.dispose();
  // An installed plugin has more actions. With few rows its fields share rows.
  const packed = fixture("mixed", 60, 20);
  packed.tab(2);
  packed.key("enter");
  text = packed.text();
  assert.match(text, /Status: ● installed · Version: /);
  assert.match(text, /Marketplace: marketplace-01 · Scope: user/);
  assert.ok(packed.app.listHeight >= packed.app.activeItems.length);
  packed.app.dispose();
});

test("an installed partial plugin no longer says “before continuing”", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.openOperation("install", a.plugins[0]);
  a.target.partial = true;
  a.execute();
  a.go("plugin", { plugin: a.pluginView(a.plugins[0], "project") });
  assert.match(f.text(), /Installed without its unsupported content; see Info\./);
  assert.doesNotMatch(f.text(), /before continuing/);
  a.dispose();
});

test("Install pages all of Info without moving its warning, options or focus", () => {
  for (const [width, height] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", width, height);
    const a = f.app;
    const plugin = a.plugins[0];
    plugin.description = Array.from({ length: 37 }, (_, i) => `Detail ${i}.`).join("\n");
    a.render();
    f.key("enter");
    f.key("enter");
    assert.match(f.text(), /⊖ review-kit@community-tools/);
    assert.match(f.text(), /lspServers · unsupported/);
    assert.match(f.text(), /PgUp\/PgDn info/);
    assert.ok(!a.items().some((item) => a.text(item) === "Info"));
    const cursor = a.cursor;
    const top = a.listTop;
    const options = { ...a.target };
    const first = f.text();
    f.key("\x1b[<65;10;6M");
    assert.equal(a.infoWindow.offset, 1);
    f.key("previous");
    assert.equal(f.text(), first);
    let seen = "";
    for (let i = 0; i < 50; i++) {
      const screen = f.text();
      seen += screen;
      assert.match(screen, /⚠ Plugins can run code/);
      assert.match(screen, /❯ Configuration/);
      assert.match(screen, /\[ \] Partial/);
      assert.equal(a.cursor, cursor);
      assert.equal(a.listTop, top);
      if (screen.includes("Detail 36.")) break;
      f.key("next");
    }
    for (let i = 0; i < 37; i++) assert.ok(seen.includes(`Detail ${i}.`));
    assert.match(seen, /Skills · supported/);
    assert.match(seen, /requires pi-subagents/);
    assert.deepEqual(a.target, options);
    assert.equal(a.messages.length, 0);
    f.size.columns = 60;
    f.size.rows = 20;
    assert.match(f.text(), /❯ Configuration/);
    f.key("escape");
    assert.equal(a.page, "plugin");
    a.dispose();
  }
});

test("a one-plugin selection shows local information without fetching a remote source", () => {
  const f = fixture("mixed", 60, 20);
  const a = f.app;
  const remote = a.plugins[2];
  a.selected.add(a.pluginId(remote));
  f.key("i");
  assert.match(f.text(), /research-tools@/);
  assert.match(f.text(), /Status: remote/);
  f.key("next");
  assert.match(f.text(), /Compatibility unknown/);
  assert.equal(remote.remote, true);
  assert.equal(a.messages.length, 0);
  assert.match(f.text(), /❯ Install 1 plugin/);
  f.key("escape");
  assert.equal(a.selected.size, 1);
  a.dispose();
});

test("a compact single selection shows the reason for Partial alongside the chosen scope", () => {
  for (const [index, reason] of [
    [5, /workspace, apiToken/],
    [7, /MCP server: events · unsupported/],
  ]) {
    const f = fixture("mixed", 60, 20);
    const a = f.app;
    a.selected.add(a.pluginId(a.plugins[index]));
    f.key("i");
    assert.match(f.text(), reason);
    f.key("left");
    assert.match(f.text(), /\(x\) Project/);
    assert.doesNotMatch(f.text(), /\[user\]/);
    f.key("next");
    f.key("end");
    f.key("enter");
    assert.match(f.text(), reason);
    assert.doesNotMatch(f.text(), /See Selected plugins/);
    assert.equal(a.target.partial, false);
    a.dispose();
  }
});

test("the install form warns that plugins can run code", () => {
  const f = fixture("mixed", 80, 24),
    a = f.app;
  f.key("enter");
  assert.match(f.text(), /Install shows what Partial will omit/);
  f.key("enter");
  assert.equal(a.page, "operation");
  assert.match(f.text(), /⚠ Plugins can run code on your computer\./);
  // The warning is text: the page still opens on its first control. Only Project scope has
  // this plugin's marketplace, so the scope is text too.
  assert.match(f.text(), /Scope: Project \(this repository\)\s*\n\s*❯ Configuration:/);
  a.openOperation("uninstall", a.plugins[1]);
  assert.doesNotMatch(f.text(), /can run code/);
  a.dispose();
});

test("a narrow row keeps the marketplace and the scope and cuts with one ellipsis", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  a.plugins[0].name = "a-plugin-with-a-very-long-name-that-cannot-fit";
  const lines = f.text().split("\n");
  assert.match(lines[a.listTop], /\[ \] ⊖ a-plugin-with-a…  @community-tools  \[project\]/);
  assert.doesNotMatch(lines[a.listTop], /partially-available/);
  assert.match(lines[a.listTop + 1], /…/);
  assert.doesNotMatch(f.text(), /\.\.\./);
  f.size.columns = 100;
  // With room, the name shows whole before the status word comes back.
  assert.match(f.text(), /that-cannot-fit {2}@community-tools {2}\[project\]/);
  assert.match(f.text(), /tool-05 \(partially-available\) {2}@marketplace-05/);
  a.dispose();
});

test("the Messages badge reads 100+ only above 100 messages", () => {
  const f = fixture("messages", 100, 32),
    a = f.app;
  assert.match(f.text(), /Messages \(100\+\)/);
  a.messages.length = 100;
  assert.match(f.text(), /Messages \(100\) /);
  a.dispose();
});

test("uninstall returns to the list, and an update with nothing to do changes nothing", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(2);
  f.key("enter");
  assert.equal(a.page, "plugin");
  a.activeItems.find((item) => a.text(item) === "Update now").run();
  a.render();
  a.activeItems.find((item) => a.text(item) === "Update").run();
  assert.equal(a.page, "plugin");
  assert.match(f.text(), /✓ \S+ is already up to date\./);
  assert.equal(a.reloadScopes.size, 0);
  assert.doesNotMatch(f.text(), /Reload now/);
  a.activeItems.find((item) => a.text(item) === "Uninstall").run();
  a.render();
  a.activeItems.find((item) => a.text(item) === "Uninstall").run();
  assert.equal(a.page, "removal");
  f.key("right");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.equal(a.tab, 1);
  assert.match(f.text(), /✓ Uninstalled formatter\./);
  a.dispose();
});

test("a removal that cannot run offers only the way back", () => {
  const f = fixture("mixed", 80, 24),
    a = f.app;
  a.openOperation("uninstall", a.plugins[1]);
  a.target.local = true;
  a.go("removal", a.detail);
  const lines = f.text().split("\n");
  assert.match(f.text(), /⊘ Plugin is declared in Base\./);
  assert.equal(lines.at(-1).trim(), "Esc back · ? help");
  assert.doesNotMatch(f.text(), /Cancel|Uninstall {2}/);
  a.dispose();
});

test("Pending with matching records shows no Apply action", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  f.tab(4);
  assert.equal(a.activeItems.length, 0);
  assert.match(f.text(), /No pending changes\. Configuration edits appear here\./);
  a.dispose();
  const g = fixture("mixed", 80, 24);
  g.tab(4);
  assert.match(g.text(), /❯ Apply Project changes/);
  g.app.dispose();
});

test("a message keeps a blank row above its actions, and every Settings row is described", () => {
  const f = fixture("messages", 80, 24),
    a = f.app;
  f.key("enter");
  const lines = f.text().split("\n");
  // A failure offers Retry first, as TUI-S15 says.
  const retry = lines.findIndex((line) => line.includes("Retry"));
  assert.equal(lines[retry - 1].trim(), "");
  assert.match(lines[retry - 2], /\/claude:plugin marketplace update/);
  assert.match(lines[retry + 1], /Dismiss message/);
  f.key("escape");
  f.tab(6);
  for (const item of a.activeItems) assert.ok(item.description, a.text(item));
  assert.equal(a.activeItems.filter((item) => a.text(item).startsWith("Import")).length, 1);
  a.dispose();
});

/** A press and release of the first mouse button at a 0-based cell. */
const click = (f, x, y) => {
  f.app.handleInput(`\x1b[<0;${x + 1};${y + 1}M`);
  f.app.handleInput(`\x1b[<0;${x + 1};${y + 1}m`);
};
const rowOf = (f, text) => {
  const row = f
    .text()
    .split("\n")
    .findIndex((line) => line.includes(text));
  assert.ok(row >= 0, `No row holds: ${text}`);
  return row;
};

test("the list takes the keyboard as soon as it has a row", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  assert.match(f.text(), /❯ Bootstrap/);
  assert.match(f.text(), /\n {2}Enter select\n/);
  f.key("enter");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.match(f.text(), /❯ \[ \] ○ frontend-design/);
  assert.doesNotMatch(f.text(), /❯ Bootstrap|Enter select/);
  f.key(" ");
  assert.match(f.text(), /❯ \[x\] ○ frontend-design/);
  a.dispose();
  // A control key pressed in the search field opens its page, and Escape returns to the list.
  const g = fixture("mixed", 80, 24);
  for (const [tab, control] of [
    [1, "filters"],
    [2, "actions"],
    [3, "add"],
  ]) {
    g.tab(tab);
    g.key("/");
    g.key(control);
    assert.notEqual(g.app.page, "root");
    g.key("escape");
    assert.equal(g.app.page, "root");
    assert.equal(g.app.editing, null);
    assert.equal(g.app.focus, -1);
    assert.match(g.text(), /\n {2}❯ /);
    g.key("down");
    assert.equal(g.app.cursor, 1);
  }
  g.app.dispose();
});

test("Filters keeps the cursor on a row that does something, and on the row it changed", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const current = () => a.text(a.activeItems[a.cursor]);
  f.key("filters");
  assert.equal(current(), "[ ] Installed");
  // Leaving the search field goes to a row, not to the Status heading.
  f.key("/");
  f.key("enter");
  assert.equal(current(), "[ ] Installed");
  // After a search the cursor is on the first marketplace that the search found.
  f.key("/");
  for (const c of "marketplace-1") f.key(c);
  f.key("enter");
  assert.equal(current(), "[x] marketplace-10 [project]");
  f.key(" ");
  assert.equal(current(), "[ ] marketplace-10 [project]");
  f.key("escape");
  // A change shows or dims a bulk row, and the cursor stays on the changed row.
  f.key("end");
  const last = current();
  f.key(" ");
  assert.equal(current(), last.replace("[x]", "[ ]"));
  // A bulk row runs with Enter, and the footer says so.
  while (current() !== "Clear marketplace selection") f.key("up");
  assert.match(f.text(), /Enter select · type to search marketplaces/);
  assert.doesNotMatch(f.text().split("\n").at(-2), /Space toggle/);
  f.key("enter");
  // Clear went dim, so a row beside it that does something takes the cursor.
  assert.equal(a.selectedMarkets.size, 0);
  assert.equal(a.activeItems[a.cursor].readOnly, undefined);
  assert.match(f.text(), /\n {2}❯ /);
  // A search that finds nothing says so, and offers no bulk row.
  f.key("/");
  for (const c of "zzz") f.key(c);
  f.key("enter");
  assert.match(f.text(), /No marketplaces match “zzz”\. Esc clears the search\./);
  assert.doesNotMatch(f.text(), /Select all marketplaces/);
  a.dispose();
});

test("a failed Space on Installed stays on the list with the error", () => {
  const f = fixture("failure", 100, 32),
    a = f.app;
  f.tab(2);
  f.key(" ");
  assert.equal(a.page, "root");
  assert.equal(a.stack.length, 0);
  assert.match(f.text(), /⊘ Disable failed for formatter: source unreachable\. See Messages\./);
  f.key(" ");
  assert.match(f.text(), /◍ formatter/);
  assert.match(f.text(), /✓ Disabled formatter\./);
  a.dispose();
});

test("Pending shows Apply immediately before the read-only plan", () => {
  for (const [width, height] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", width, height);
    const a = f.app;
    f.key(" ");
    const [picked] = a.selected;
    assert.ok(picked);
    f.tab(4);
    assert.match(f.text(), /Pending/);
    assert.match(
      f.text(),
      /❯ Apply Project changes\s*\n\s*Install formatter@marketplace-01 \[project\]/,
    );
    assert.doesNotMatch(f.text(), /\[[x ]\]|Space|Apply all pending changes/);
    assert.equal(a.activeItems.length, 2);
    assert.ok(a.activeItems[1].readOnly);
    click(f, 5, rowOf(f, "Install formatter"));
    f.key(" ");
    assert.equal(a.messages.length, 0);
    assert.equal(a.reloadScopes.size, 0);
    assert.match(f.text(), /❯ Apply Project changes/);
    f.key("enter");
    assert.equal(a.messages[0].command, "/claude:plugin apply --scope project");
    assert.match(f.text(), /No pending changes\./);
    assert.match(f.text(), /❯ Reload now/);
    assert.doesNotMatch(f.text(), /Apply |Install formatter/);
    assert.deepEqual([...a.selected], [picked]);
    a.dispose();
  }
});

test("Pending compares both scopes even when no operation marked them as changed", () => {
  const f = fixture("mixed");
  const a = f.app;
  a.declarations.delete("formatter@marketplace-01:project");
  f.tab(6);
  for (const k of ["down", "enter", "enter"]) f.key(k);
  f.tab(4);
  assert.match(f.text(), /No pending changes/);
  assert.doesNotMatch(f.text(), /Apply /);
  const id = "formatter@marketplace-01:user";
  a.declarations.get(id).enabled = false;
  assert.match(f.text(), /❯ Apply User changes\s*\n\s*Disable formatter/);
  a.declarations.delete(id);
  assert.match(f.text(), /❯ Apply User changes\s*\n\s*Uninstall formatter/);
  f.key("scope");
  assert.match(f.text(), /No pending changes in Project scope/);
  assert.doesNotMatch(f.text(), /Apply |Uninstall formatter/);
  f.key("scope");
  click(f, 6, rowOf(f, "Apply User changes"));
  assert.equal(a.messages[0].command, "/claude:plugin apply --scope user");
  assert.ok(!a.installations.has(id));
  assert.deepEqual(a.pendingPlan(), []);
  a.dispose();
});

test("Pending applies every change in the chosen scope and keeps hidden changes pending", () => {
  const f = fixture("pending", 60, 20);
  const a = f.app;
  assert.match(f.text(), /❯ Apply all pending changes/);
  f.key("scope");
  assert.match(f.text(), /❯ Apply Project changes/);
  assert.doesNotMatch(f.text(), /\[user\]/);
  f.key("enter");
  assert.equal(a.installations.get("tool-10@marketplace-10:project").enabled, false);
  assert.ok(a.installations.has("formatter@marketplace-01:project"));
  assert.equal(a.installations.get("formatter@marketplace-01:user").enabled, true);
  assert.deepEqual([...a.reloadScopes], ["project"]);
  assert.match(f.text(), /No pending changes in Project scope\./);
  assert.doesNotMatch(f.text(), /Apply /);
  f.key("scope");
  assert.match(f.text(), /Apply User changes\s*\n\s*Disable formatter@marketplace-01 \[user\]/);
  f.key("home");
  f.key("enter");
  assert.equal(a.installations.get("formatter@marketplace-01:user").enabled, false);
  assert.deepEqual(a.pendingPlan(), []);
  a.dispose();
});

test("Home returns from the last page of Pending to Apply for both scopes", () => {
  const f = fixture("pending", 60, 20);
  const a = f.app;
  for (const plugin of a.plugins.slice(14))
    a.declarations.set(a.pluginId(plugin) + ":" + plugin.scope, { ...plugin });
  a.reloadScopes.add("project");
  assert.match(f.text(), /↑ ↓ scroll · Enter apply/);
  assert.doesNotMatch(f.text(), /↓ Reload now/);
  f.key("down");
  assert.equal(a.offset, 1);
  a.reloadScopes.clear();
  a.render();
  f.key("end");
  assert.match(f.text(), /Install tool-29/);
  assert.doesNotMatch(f.text(), /❯|Enter apply/);
  f.key("enter");
  assert.equal(a.messages.length, 0);
  f.key("home");
  assert.match(f.text(), /❯ Apply all pending changes/);
  f.key("enter");
  assert.equal(a.messages[0].command, "/claude:plugin apply");
  assert.deepEqual(a.pendingPlan(), []);
  assert.deepEqual([...a.reloadScopes], ["project", "user"]);
  a.dispose();
});

test("a plugin installs only into a scope that does not hold it", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const labels = () => a.items().map((item) => a.text(item));
  f.tab(2);
  f.key("enter");
  assert.equal(a.detail.plugin.name, "formatter");
  assert.ok(labels().includes("Install in Project scope"));
  assert.ok(!labels().some((label) => /another scope|User scope/.test(label)));
  a.items()
    .find((item) => a.text(item) === "Install in Project scope")
    .run();
  a.render();
  // The form names the one free scope and offers no choice of scope.
  assert.ok(labels().includes("Scope: Project (this repository)"));
  f.key("end");
  f.key("enter");
  assert.equal(a.page, "plugin");
  assert.match(f.text(), /✓ Installed formatter in Project scope\./);
  // The page keeps the record that it showed, and no scope is left to install into.
  assert.equal(a.detail.plugin.scope, "user");
  assert.ok(!labels().some((label) => label.startsWith("Install in")));
  assert.ok(a.installations.has("formatter@marketplace-01:project"));
  a.dispose();
});

test("a control shows only where it has something to act on", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  assert.doesNotMatch(f.text(), /Filters/);
  f.tab(2);
  assert.doesNotMatch(f.text(), /Actions/);
  f.key("actions");
  assert.equal(a.page, "root");
  f.tab(3);
  assert.doesNotMatch(f.text(), /Actions/);
  a.dispose();
});

test("a selection does not move the list, and the footer names the install key", () => {
  for (const [columns, rows] of [
    [80, 24],
    [100, 32],
    [60, 20],
  ]) {
    const f = fixture("mixed", columns, rows),
      a = f.app;
    const before = [a.listTop, a.capacity];
    f.key(" ");
    assert.equal(a.selected.size, 1);
    assert.deepEqual([a.listTop, a.capacity], before);
    assert.doesNotMatch(f.text(), /Install selected/);
    assert.match(f.text(), /i install 1/);
    a.dispose();
  }
});

test("every character typed on a list starts a new search", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  // A digit searches. It does not switch tabs.
  f.key("5");
  assert.equal(a.tab, 0);
  assert.equal(a.query, "5");
  f.key("enter");
  // A character typed on the list replaces the last search, and `/` opens an empty field.
  f.key("t");
  assert.equal(a.query, "t");
  f.key("enter");
  f.key("/");
  assert.equal(a.query, "");
  assert.equal(a.editing, "query");
  // Up from the first row is the way back into a search to change it.
  for (const c of "tool") f.key(c);
  f.key("enter");
  f.key("up");
  f.key("-");
  assert.equal(a.query, "tool-");
  a.dispose();
});

test("a text field has Delete, Ctrl+W, Ctrl+U and Ctrl+K", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("/");
  for (const c of "ab cd") f.key(c);
  f.key("\x17");
  assert.equal(a.query, "ab ");
  f.key("home");
  f.key("\x1b[3~");
  assert.equal(a.query, "b ");
  f.key("right");
  f.key("\x0b");
  assert.equal(a.query, "b");
  f.key("end");
  f.key("\x15");
  assert.equal(a.query, "");
  a.dispose();
});

test("a form with nothing to choose runs from the page that names it", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(3);
  f.key("enter");
  assert.match(f.text(), /‹ community-tools \[project\]\n/);
  assert.doesNotMatch(f.text(), /Marketplace details/);
  a.items()
    .find((item) => a.text(item) === "Update marketplace")
    .run();
  assert.equal(a.page, "market");
  assert.match(f.text(), /✓ Updated marketplace community-tools\./);
  // A page with a short source needs no Info: the page is the Info view.
  assert.ok(!a.items().some((item) => a.text(item) === "Info"));
  a.dispose();
});

test("the pointer changes a box on any page, and every row of an item is its target", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  // The description row of a plugin moves the cursor to that plugin.
  click(f, 20, a.listTop + 3);
  assert.equal(a.cursor, 1);
  // A box in a form changes on the first click, focused or not.
  f.key("enter");
  f.key("enter");
  assert.equal(a.page, "operation");
  assert.equal(a.target.map, false);
  click(f, 5, rowOf(f, "[ ] Map model"));
  assert.equal(a.target.map, true);
  f.key("escape");
  f.key("escape");
  f.key("filters");
  assert.ok(!a.statusFilters.has("unavailable"));
  click(f, 5, rowOf(f, "[ ] Unavailable"));
  assert.ok(a.statusFilters.has("unavailable"));
  a.dispose();
});

test("Page Down at the end goes to the last row, and Page Up at the start to the first", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  for (let i = 0; i < 10; i++) f.key("next");
  assert.equal(a.cursor, a.activeItems.length - 1);
  for (let i = 0; i < 10; i++) f.key("previous");
  assert.equal(a.cursor, 0);
  a.dispose();
});

test("Help does not open itself, and a page shows a range only when it needs one", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("?");
  assert.equal(a.stack.length, 1);
  assert.doesNotMatch(f.text().split("\n").at(-1), /\? help/);
  f.key("?");
  assert.equal(a.stack.length, 1);
  f.key("escape");
  assert.match(f.text(), /1–\d+ of \d+/);
  assert.match(f.text().split("\n").at(-1), /PgUp\/PgDn page/);
  // Installed fits on one page: a range, and no paging keys.
  f.tab(2);
  assert.match(f.text(), /1–5 of 5/);
  assert.doesNotMatch(f.text(), /PgUp/);
  // A form whose rows all show has no range.
  f.key("enter");
  assert.doesNotMatch(f.text(), /\d+–\d+ of \d+|0 items/);
  a.dispose();
});

test("a confirmation keeps its choices under its text", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(2);
  f.key("enter");
  a.items()
    .find((item) => a.text(item) === "Uninstall")
    .run();
  a.render();
  f.key("end");
  f.key("enter");
  assert.equal(a.page, "removal");
  const lines = f.text().split("\n");
  const choices = lines.findIndex((line) => /Cancel\s+Uninstall/.test(line));
  assert.equal(lines[choices - 1].trim(), "");
  assert.match(lines[choices - 2], /Reload after removal/);
  // Cancel is the default, and it is one click away.
  click(f, 3, choices);
  assert.equal(a.page, "operation");
  a.dispose();
});

test("an action runs on the release of the mouse button, and its result stays", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(3);
  f.key("enter");
  const row = rowOf(f, "Update marketplace");
  click(f, 6, row);
  // The press only arms the row. A release somewhere else cancels.
  a.handleInput(`\x1b[<0;7;${row + 1}M`);
  assert.doesNotMatch(f.text(), /✓ Updated marketplace/);
  a.handleInput(`\x1b[<0;7;${row + 4}m`);
  assert.doesNotMatch(f.text(), /✓ Updated marketplace/);
  a.handleInput(`\x1b[<0;7;${row + 1}M`);
  a.handleInput(`\x1b[<0;7;${row + 1}m`);
  assert.match(f.text(), /✓ Updated marketplace community-tools\./);
  // The next key is a new interaction, and it clears the result.
  f.key("down");
  assert.doesNotMatch(f.text(), /✓ Updated marketplace/);
  a.dispose();
});

test("the plugin actions of a marketplace act on its own scope, or do not show", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const labels = () => a.items().map((item) => a.text(item));
  const market = a.markets.find((m) => m.name === "marketplace-10");
  a.go("market", { market });
  assert.ok(labels().includes("Update plugins"));
  a.items()
    .find((item) => a.text(item) === "Update plugins")
    .run();
  // The form names the marketplace's scope, where its installed plugin is.
  assert.equal(a.target.scope, "project");
  assert.ok(labels().includes("Scope: Project (this repository)"));
  a.execute();
  assert.equal(a.messages[0].text, "Updated 1 plugin of marketplace-10.");
  // A marketplace with no installed plugin offers neither action.
  a.go("market", { market: a.markets[0] });
  assert.ok(!labels().some((label) => /^(Update|Reinstall) plugins$/.test(label)));
  assert.ok(labels().includes("Update marketplace"));
  // Without a target, a bulk action has nothing to do: no error, and no reload.
  a.reloadScopes.clear();
  a.installations.clear();
  a.openOperation("reinstall");
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.match(
    a.messages[0].text,
    /^Nothing to reinstall: no plugins are installed in \w+ scope\.$/,
  );
  // The form closes: nothing is left to choose.
  assert.equal(a.page, "market");
  assert.equal(a.reloadScopes.size, 0);
  a.dispose();
});

test("a removed marketplace leaves the cursor on the row that took its place", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(3);
  f.key("next");
  f.key("down");
  const removed = a.text(a.activeItems[a.cursor]);
  const follower = a.text(a.activeItems[a.cursor + 1]);
  const offset = a.offset;
  f.key("enter");
  a.items()
    .find((item) => a.text(item) === "Remove marketplace")
    .run();
  a.render();
  // One scope and one configuration: the question shows with no form before it (TUI-S37).
  assert.equal(a.page, "removal");
  f.key("right");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.equal(a.offset, offset);
  assert.equal(a.text(a.activeItems[a.cursor]), follower);
  assert.ok(!a.activeItems.some((item) => a.text(item) === removed));
  a.dispose();
});

test("Retry runs the failed operation again, and only while it can change something", () => {
  const f = fixture("failure", 100, 32),
    a = f.app;
  f.tab(2);
  f.key(" ");
  const failure = a.messages[0];
  assert.equal(failure.error, true);
  assert.ok(a.retryable(failure));
  a.go("message", { message: failure });
  a.items()
    .find((item) => a.text(item) === "Retry")
    .run();
  assert.equal(a.messages[0].text, "Disabled formatter.");
  assert.match(a.messages[0].command, /disable formatter/);
  // The plugin is disabled now, so a second Retry of the Disable would change nothing.
  assert.ok(!a.retryable(failure));
  a.dispose();
});

test("a description of more than two rows ends with a cut mark", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key(" ");
  f.key("i");
  a.items()
    .find((item) => a.text(item).startsWith("Selected plugins"))
    .run();
  const lines = f.text().split("\n");
  const name = lines.findIndex((line) => line.includes("review-kit@community-tools"));
  assert.match(lines[name + 2], /…\s*$/);
  a.dispose();
});

test("Page Down moves the cursor by a page, and Escape returns to the plugin's own row", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const page = a.capacity;
  f.key("next");
  assert.equal(a.cursor, page);
  f.key("previous");
  assert.equal(a.cursor, 0);
  // An install in the other scope adds a row above. The cursor returns to the row it left.
  f.tab(2);
  f.key("enter");
  a.items()
    .find((item) => a.text(item) === "Install in Project scope")
    .run();
  a.render();
  f.key("end");
  f.key("enter");
  f.key("escape");
  assert.equal(a.page, "root");
  assert.match(a.text(a.activeItems[a.cursor]), /formatter.*\[user\]/);
  a.dispose();
});

test("a click on a row takes the keyboard from the search field", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("/");
  assert.equal(a.editing, "query");
  const row = rowOf(f, "research-tools");
  click(f, 20, row);
  assert.equal(a.editing, null);
  assert.equal(f.text().match(/❯/g).length, 1);
  assert.match(a.text(a.activeItems[a.cursor]), /research-tools/);
  assert.match(f.text().split("\n").at(-2), /Space select/);
  a.dispose();
});

test("an empty search field leaves the arrows to the tabs", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("/");
  assert.match(f.text().split("\n").at(-2), /Type to search · ← → tabs · ↓ \/ Enter results/);
  f.key("right");
  assert.equal(a.tab, 1);
  assert.equal(a.editing, null);
  f.key("/");
  f.key("f");
  assert.match(f.text().split("\n").at(-2), /← → caret/);
  f.key("right");
  assert.equal(a.tab, 1);
  // With no match there are no results to go to.
  for (const c of "zzz") f.key(c);
  assert.doesNotMatch(f.text().split("\n").at(-2), /results/);
  a.dispose();
});

test("a result says what is true when Local overrides the value that was written", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["base", "local"];
  p.enabledLayers = { base: false, local: false };
  p.enabled = false;
  a.openOperation("enable", p);
  a.target.local = false;
  a.execute();
  assert.equal(p.enabled, false);
  assert.equal(a.messages[0].error, true);
  assert.equal(
    a.messages[0].text,
    "formatter stays disabled: Local disables it. Choose Local to enable it.",
  );
  // The command refuses before it writes anything.
  assert.deepEqual(p.enabledLayers, { base: false, local: false });
  a.dispose();
});

test("a new installation has its own state, and Space on it disables it", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("formatter@marketplace-01:user");
  a.openOperation("disable", p);
  assert.equal(p.enabled, false);
  a.openOperation("install", a.pluginView(p, "user"));
  assert.equal(a.target.scope, "project");
  a.execute();
  const added = a.installations.get("formatter@marketplace-01:project");
  assert.equal(added.enabled, true);
  assert.equal(added.enabledLayers, undefined);
  a.switchTab(1);
  a.render();
  a.activeItems.find((item) => item.id === "formatter@marketplace-01:project").select();
  assert.equal(a.messages[0].text, "Disabled formatter in Project scope.");
  assert.equal(added.enabled, false);
  a.dispose();
});

test("a selection survives an operation elsewhere, and a marketplace's page counts its own", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("down");
  f.key("down");
  f.key(" ");
  const picked = [...a.selected];
  assert.equal(picked.length, 1);
  f.tab(2);
  f.key(" ");
  assert.match(a.messages[0].text, /^Disabled /);
  f.tab(1);
  assert.deepEqual([...a.selected], picked);
  assert.match(f.text().split("\n").at(-2), /i install 1 · Enter details/);
  // Another marketplace's page neither counts nor installs that selection.
  const other = a.markets.find(
    (m) => !picked[0].endsWith(`@${m.name}`) && m.name !== "marketplace-01",
  );
  a.go("market-plugins", { market: other });
  a.render();
  assert.doesNotMatch(f.text().split("\n").at(-2), /i install/);
  f.key("i");
  assert.equal(a.page, "market-plugins");
  assert.equal(a.editing, "pluginQuery");
  a.dispose();
});

test("after Bootstrap the cursor is on the same item, or on the new marketplace", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key("down");
  f.key("down");
  f.key("down");
  const before = a.activeItems[a.cursor].id;
  f.key("bootstrap");
  f.key("enter");
  assert.equal(a.page, "root");
  assert.equal(a.activeItems[a.cursor].id, before);
  const g = fixture("mixed", 100, 32),
    b = g.app;
  g.tab(3);
  g.key("down");
  g.key("down");
  g.key("bootstrap");
  g.key("enter");
  assert.equal(b.activeItems[b.cursor].id, "claude-plugins-official:user");
  a.dispose();
  b.dispose();
});

test("Retry does not show for an install that a later run completed", () => {
  const f = fixture("failure", 100, 32),
    a = f.app;
  a.openOperation("install", a.plugins[6]);
  a.execute();
  const failure = a.messages[0];
  assert.equal(failure.error, true);
  assert.ok(a.retryable(failure));
  a.execute();
  assert.match(a.messages[0].text, /^Installed /);
  assert.ok(!a.retryable(failure));
  a.dispose();
});

test("a page with nothing to search offers no search, and says what to do", () => {
  const f = fixture("empty", 80, 24),
    a = f.app;
  f.tab(2);
  assert.doesNotMatch(f.text(), /type to search/);
  a.markets.push({ name: "tools", scope: "user", source: "acme/tools", auto: false });
  a.selectedMarkets.add("tools");
  a.switchTab(0);
  a.render();
  assert.match(f.text(), /No plugins in your marketplaces\. Add a marketplace, or update the ones/);
  assert.doesNotMatch(f.text(), /type to search|⌕/);
  a.go("market-plugins", { market: a.markets[0] });
  a.render();
  assert.match(f.text(), /No plugins in this marketplace\./);
  assert.doesNotMatch(f.text(), /type to search|⌕/);
  a.dispose();
});

test("a Partial failure names the plugins and shows the omitted components inline", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const partial = a.plugins.filter((p) => p.partial && !p.installed && !p.blocked).slice(0, 2);
  a.openOperation("install", partial);
  a.execute();
  assert.equal(
    a.messages[0].text,
    `Needs Partial: ${partial.map((p) => p.name).join(", ")}. See Selected plugins.`,
  );
  a.back();
  a.openOperation("install", partial[0]);
  a.execute();
  assert.equal(a.messages[0].text, `${partial[0].name} needs Partial.`);
  assert.match(f.text(), /lspServers · unsupported/);
  assert.ok(!a.items().some((item) => a.text(item) === "Info"));
  a.dispose();
});

test("the footer names the one thing Space does, and a cleared search keeps its row", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.key(" ");
  assert.match(f.text().split("\n").at(-2), /Space deselect · i install 1 · Enter details/);
  f.tab(2);
  assert.match(f.text().split("\n").at(-2), /Space disable · Enter details/);
  f.key(" ");
  assert.match(f.text().split("\n").at(-2), /Space enable · Enter details/);
  f.tab(3);
  for (const c of "08") f.key(c);
  f.key("enter");
  const found = a.activeItems[a.cursor].id;
  assert.match(found, /^marketplace-08:/);
  f.key("escape");
  assert.equal(a.query, "");
  assert.equal(a.activeItems[a.cursor].id, found);
  // A marketplace is found by its source too, and by terms in any order.
  for (const c of "example team") f.key(c);
  f.key("enter");
  assert.ok(a.activeItems.length >= 1);
  a.dispose();
});

test("an uninstall that leaves the plugin installed says so", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["base", "local"];
  a.reloadScopes.clear();
  a.go("plugin", { plugin: p });
  a.openOperation("uninstall", p);
  assert.equal(a.page, "operation");
  a.go("removal", a.detail);
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.messages[0].text, "formatter stays installed: uninstall it from Local too.");
  assert.doesNotMatch(a.messages[0].command, /--prune/);
  assert.equal(a.reloadScopes.size, 0);
  // The plugin's page still has a plugin to show.
  assert.equal(a.page, "plugin");
  a.dispose();
});

test("a form on a record offers only the configurations that declare it", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["local"];
  p.local = true;
  a.go("plugin", { plugin: p });
  a.render();
  // Only Local declares it: Disable has nothing to choose and writes Local.
  a.items()
    .find((item) => a.text(item) === "Disable plugin")
    .run();
  assert.equal(a.page, "plugin");
  assert.equal(p.enabled, false);
  assert.deepEqual(a.layers(p), ["local"]);
  assert.match(a.messages[0].command, /disable formatter@marketplace-01 --scope user --local/);
  // With both configurations declaring it, the form offers the choice.
  p.layers = ["base", "local"];
  a.openOperation("enable", p);
  assert.equal(a.page, "operation");
  a.render();
  assert.match(f.text(), /Configuration: \( \) Base {2}\(x\) Local/);
  a.dispose();
});

test("Autoapply says when another configuration overrides the value", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.autoapply = { "project:true": true };
  f.tab(6);
  for (const k of ["enter", "down", " ", " "]) f.key(k);
  assert.equal(a.autoapply["project:false"], false);
  assert.equal(a.messages[0].error, false);
  assert.equal(
    a.messages[0].text,
    "Turned Autoapply off in Project scope (Base). Local keeps it on.",
  );
  a.dispose();
});

test("an open batch form drops a plugin that was installed from its own page", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const [first, second] = a.plugins.filter((p) => !p.installed && !p.blocked && !p.partial);
  a.selected.add(a.pluginId(first));
  a.selected.add(a.pluginId(second));
  a.render();
  f.key("i");
  assert.match(f.text(), /‹ Install · 2 plugins/);
  a.go("targets", a.detail);
  a.go("plugin", { plugin: first });
  a.openOperation("install", first);
  a.execute();
  f.key("escape");
  assert.equal(a.page, "targets");
  assert.equal(a.activeItems.length, 1);
  f.key("escape");
  assert.match(f.text(), /‹ Install · 1 plugin\n/);
  // With its last plugin installed, the batch has nothing left and its pages close.
  a.go("targets", a.detail);
  a.go("plugin", { plugin: second });
  a.openOperation("install", second);
  a.execute();
  f.key("escape");
  assert.equal(a.page, "root");
  a.dispose();
});

test("Escape leaves the add form at once, with text or without", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  f.tab(3);
  f.key("add");
  for (const c of "acme/tools") f.key(c);
  f.key("escape");
  assert.equal(a.page, "root");
  assert.equal(a.tab, 2);
  a.dispose();
});

test("a list that the filters emptied names the filters, and the install form opens on Install", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.statusFilters.clear();
  a.render();
  assert.equal(a.activeItems.length, 0);
  assert.match(f.text().split("\n").at(-2), /Ctrl\+F filters/);
  assert.doesNotMatch(f.text().split("\n").at(-2), /type to search/);
  const g = fixture("mixed", 100, 32),
    b = g.app;
  const plain = b.plugins.find((p) => !p.installed && !p.blocked && !p.partial);
  b.openOperation("install", plain);
  b.render();
  assert.equal(b.text(b.activeItems[b.cursor]), "Install");
  b.back();
  const partial = b.plugins.find((p) => !p.installed && !p.blocked && p.partial);
  b.openOperation("install", partial);
  b.render();
  assert.match(b.text(b.activeItems[b.cursor]), /^Configuration/);
  a.dispose();
  b.dispose();
});

test("an install into a scope that has the plugin installs nothing and says so", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => !x.installed && !x.blocked && !x.partial);
  a.openOperation("install", p);
  const scope = a.target.scope;
  a.execute();
  assert.match(a.messages[0].text, /^Installed /);
  a.reloadScopes.clear();
  const count = a.installations.size;
  // The same scope and configuration: refused, and the form stays.
  a.openOperation("install", [p]);
  a.target.scope = scope;
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.messages[0].text, `Already installed in ${a.scopeName(scope)}: ${p.name}.`);
  assert.equal(a.page, "operation");
  // The other configuration: a declaration only, with no reload.
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(a.messages[0].text, `Declared ${p.name} in Local: already installed.`);
  assert.equal(a.installations.size, count);
  assert.equal(a.reloadScopes.size, 0);
  assert.deepEqual(a.layers(a.installations.get(`${a.pluginId(p)}:${scope}`)), ["base", "local"]);
  a.dispose();
});

test("a bulk update moves each plugin once, and Local covers only what Local declares", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.openOperation("update");
  a.target.scope = "user";
  a.target.partial = true;
  a.execute();
  assert.match(a.messages[0].text, /^Updated \d+ plugins?\.$/);
  a.openOperation("update");
  a.target.scope = "user";
  a.target.partial = true;
  a.execute();
  assert.equal(a.messages[0].text, "Already up to date.");
  // No User plugin is declared in Local, so a Local reinstall has no target.
  const layers = [...a.installations.values()].map((p) => a.layers(p).join());
  a.reloadScopes.clear();
  a.openOperation("reinstall");
  a.target.scope = "user";
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(
    a.messages[0].text,
    "Nothing to reinstall: no plugins are declared in Local of User scope.",
  );
  assert.equal(a.reloadScopes.size, 0);
  // The form names the two things its command can cover.
  a.openOperation("reinstall");
  assert.match(f.text(), /Configurations: \(x\) All {2}\( \) Local only/);
  assert.doesNotMatch(f.text(), /Configuration: \(x\) Base/);
  a.back();
  // A reinstall writes no declaration.
  a.openOperation("reinstall");
  a.target.scope = "user";
  a.execute();
  assert.match(a.messages[0].text, /^Reinstalled \d+ plugins?\.$/);
  assert.deepEqual(
    [...a.installations.values()].map((p) => a.layers(p).join()),
    layers,
  );
  a.dispose();
});

test("a marketplace with no installed plugin is removed with no reload", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.reloadScopes.clear();
  const market = a.markets.find(
    (m) => ![...a.installations.values()].some((p) => p.market === m.name && p.scope === m.scope),
  );
  a.openOperation("marketplace remove", market);
  assert.equal(a.page, "removal");
  assert.doesNotMatch(f.text(), /Reload after removal/);
  a.execute();
  assert.equal(a.messages[0].text, `Removed marketplace ${market.name}.`);
  assert.equal(a.reloadScopes.size, 0);
  assert.doesNotMatch(f.text(), /Reload now/);
  a.dispose();
});

test("Retry needs its record, a Partial refusal opens its plugin, and Bootstrap turns autoupdate on", () => {
  const f = fixture("failure", 100, 32),
    a = f.app;
  f.tab(2);
  f.key(" ");
  const failure = a.messages[0];
  assert.ok(a.retryable(failure));
  a.installations.delete("formatter@marketplace-01:user");
  assert.ok(!a.retryable(failure));
  const partial = a.plugins.find((p) => !p.installed && !p.blocked && p.partial);
  a.openOperation("install", partial);
  a.execute();
  assert.match(a.messages[0].text, /needs Partial/);
  assert.doesNotMatch(a.notice.text, /See Messages/);
  a.go("message", { message: a.messages[0] });
  const labels = a.items().map((item) => a.text(item));
  assert.ok(labels.includes("Open plugin"));
  assert.ok(!labels.includes("Retry"));
  const e = fixture("empty", 80, 24),
    b = e.app;
  e.key("enter");
  e.key("enter");
  assert.equal(b.markets[0].auto, true);
  a.dispose();
  b.dispose();
});

test("at 60 columns the sentence of an empty page wraps, and the Add form says Esc back", () => {
  const f = fixture("empty", 60, 20),
    a = f.app;
  assert.match(f.text(), /No marketplaces\. Run Bootstrap, or add one in\s*\n\s*Marketplaces\./);
  f.tab(4);
  assert.match(f.text(), /No pending changes\. Configuration edits appear\s*\n\s*here\./);
  f.tab(3);
  f.key("add");
  for (const c of "abc") f.key(c);
  assert.match(f.text().split("\n").at(-1), /Esc back/);
  assert.doesNotMatch(f.text(), /Esc done/);
  a.dispose();
});

test("a User install needs the marketplace in User scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-06");
  assert.deepEqual(a.installScopes(p), ["project"]);
  a.openOperation("install", p);
  assert.match(f.text(), /Scope: Project \(this repository\)/);
  assert.doesNotMatch(f.text(), /User \(all projects\)/);
  a.target.scope = "user";
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(
    a.messages[0].text,
    "Not added to User scope: marketplace-06. Install in Project scope.",
  );
  assert.ok(!a.installations.has("tool-06@marketplace-06:user"));
  // An installed Project plugin of a Project marketplace offers no User install.
  const installed = a.pluginView(a.plugins.find((x) => x.name === "tool-10"));
  a.back();
  a.go("plugin", { plugin: installed });
  const labels = a.items().map((item) => a.text(item));
  assert.ok(!labels.includes("Install in User scope"));
  a.dispose();
});

test("a reinstall leaves a disabled plugin alone, and a bulk update skips what needs Partial", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const off = [...a.installations.values()].find((p) => p.enabled === false);
  a.go("plugin", { plugin: a.pluginView(off) });
  assert.ok(!a.items().some((item) => a.text(item) === "Reinstall"));
  a.reloadScopes.clear();
  a.openOperation("reinstall", off);
  // The command skips it, which is no failure.
  assert.equal(a.messages[0].error, false);
  assert.equal(a.messages[0].text, `${off.name} is disabled: nothing reinstalled.`);
  assert.equal(a.reloadScopes.size, 0);
  // Without Partial, the bulk update moves what it can and names the rest.
  a.openOperation("update", undefined, true);
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.match(a.messages[0].text, /^Updated \d+ plugins?\. Needs Partial: [\w, -]+\.$/);
  const waiting = /Needs Partial: (.+)\.$/.exec(a.messages[0].text)[1].split(", ");
  for (const name of waiting)
    assert.ok([...a.installations.values()].some((p) => p.name === name && p.updateAvailable));
  a.openOperation("update", undefined, true);
  a.execute();
  assert.match(a.messages[0].text, /^Nothing updated\. Needs Partial: /);
  // A bulk reinstall names the disabled plugin that it left out.
  a.openOperation("reinstall", undefined, true);
  a.execute();
  assert.match(
    a.messages[0].text,
    new RegExp(
      `^Reinstalled \\d+ plugins\\. Disabled, not reinstalled: ${off.name}\\. Content left out: tool-11\\.$`,
    ),
  );
  a.reloadScopes.clear();
  a.dispose();
});

test("a message of a removed marketplace offers neither Retry nor Open marketplace", () => {
  const f = fixture("failure", 100, 32),
    a = f.app;
  const market = a.markets.find((m) => m.name === "community-tools");
  a.failNext = true;
  a.openOperation("marketplace update", market);
  const failure = a.messages[0];
  assert.equal(failure.error, true);
  assert.ok(a.retryable(failure));
  a.markets.splice(a.markets.indexOf(market), 1);
  assert.ok(!a.retryable(failure));
  a.go("message", { message: failure });
  const labels = a.items().map((item) => a.text(item));
  assert.ok(!labels.includes("Open marketplace"));
  assert.ok(!labels.includes("Retry"));
  a.dispose();
});

test("a long result wraps into the free rows, and pages name the configuration", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  a.autoapply = { "project:true": true };
  f.tab(6);
  for (const k of ["enter", "down", " ", " "]) f.key(k);
  const text = f.text().replace(/\s+/g, " ");
  assert.match(text, /Turned Autoapply off in Project scope \(Base\)\. Local keeps it on\./);
  assert.ok(a.render().every((line) => visibleWidth(line) <= 60));
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["base", "local"];
  a.go("plugin", { plugin: a.pluginView(p) });
  assert.match(f.text(), /Scope: user \(Base, Local\)/);
  a.dispose();
});

test("an install into Base needs the marketplace in Base", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  a.markets.find((m) => m.name === p.market).layers = ["local"];
  a.openOperation("install", p);
  assert.match(f.text(), /Configuration: Local/);
  assert.equal(a.target.local, true);
  a.target.local = false;
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.messages[0].text, "marketplace-09 is declared only in Local. Choose Local.");
  assert.ok(!a.installations.has("tool-09@marketplace-09:user"));
  a.dispose();
});

test("a new record takes the catalog's content, and a selection installs what it can", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  // tool-11 is installed in User scope at a version that the catalog has moved past.
  const held = a.pluginView(a.plugins.find((x) => x.name === "tool-11"));
  assert.equal(held.scope, "user");
  a.openOperation("install", held);
  f.size.columns = 60;
  f.size.rows = 20;
  assert.match(f.text(), /Status: partially available · Version: 2.0.0/);
  assert.match(f.text(), /lspServers · unsupported/);
  assert.doesNotMatch(f.text(), /\[user\]|1\.0\.0/);
  assert.equal(a.target.scope, "project");
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.messages[0].text, "tool-11 in Project scope needs Partial.");
  a.target.partial = true;
  a.execute();
  const fresh = a.installations.get("tool-11@marketplace-11:project");
  assert.equal(fresh.partial, true);
  assert.equal(fresh.version, "2.0.0");
  assert.equal(fresh.updateAvailable, false);
  // One plugin of a selection needs Partial: the other installs, and the first stays selected.
  const plain = a.plugins.find((x) => x.name === "tool-06");
  const partial = a.plugins.find((x) => !x.installed && !x.blocked && x.partial);
  for (const p of [plain, partial]) a.selected.add(a.pluginId(p));
  a.openOperation("install", [partial, plain]);
  a.target.scope = "project";
  a.target.partial = false;
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(a.messages[0].text, `Installed tool-06. Needs Partial: ${partial.name}.`);
  assert.ok(a.installations.has("tool-06@marketplace-06:project"));
  assert.deepEqual([...a.selected], [a.pluginId(partial)]);
  a.dispose();
});

test("an update of a disabled plugin records the version and installs nothing", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("tool-10@marketplace-10:project");
  p.enabled = false;
  a.reloadScopes.clear();
  a.openOperation("update", a.pluginView(p));
  if (a.page === "operation") a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(
    a.messages[0].text,
    "tool-10 is disabled: version 1.1.0 recorded, nothing installed.",
  );
  assert.equal(a.installations.get("tool-10@marketplace-10:project").version, "1.1.0");
  assert.equal(a.reloadScopes.size, 0);
  a.dispose();
});

test("a reset of an empty scope changes nothing", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  a.openOperation("reset");
  a.target.scope = "user";
  a.execute();
  assert.equal(a.messages[0].text, "Reset: nothing to change.");
  assert.equal(a.messages[0].error, false);
  assert.equal(a.reloadScopes.size, 0);
  a.dispose();
});

test("the Autoupdate form keeps its verb, and its result names the value that holds", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const m = a.markets.find((x) => x.name === "marketplace-01");
  m.layers = ["base", "local"];
  m.autoLayers = { base: false, local: false };
  m.auto = false;
  a.openOperation("marketplace autoupdate", m);
  assert.equal(a.operation(), "marketplace autoupdate");
  a.target.local = false;
  assert.equal(a.operation(), "marketplace autoupdate");
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(
    a.messages[0].text,
    "Enabled autoupdate for marketplace-01 in Base. Local keeps it off.",
  );
  assert.equal(m.auto, false);
  a.openOperation("marketplace autoupdate", m);
  a.target.local = false;
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Autoupdate for marketplace-01 is already on in Base. Local keeps it off.",
  );
  a.openOperation("marketplace autoupdate", m);
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].text, "Enabled autoupdate for marketplace-01 in Local.");
  assert.equal(m.auto, true);
  a.dispose();
});

test("a Messages row shows one command, and a removed marketplace leaves no pending install", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const partial = a.plugins.filter((x) => !x.installed && !x.blocked && x.partial).slice(0, 1);
  a.openOperation("install", [...partial, ...partial]);
  a.execute();
  a.back();
  f.tab(5);
  assert.match(f.text(), /\/claude:plugin install \S+ --scope \w+ {2}\+1 more/);
  assert.ok(a.activeItems[0].mark);
  // Removing the one marketplace of a pending plugin takes its declaration along.
  const pending = [...a.declarations.keys()].find((id) => !a.installations.has(id));
  const name = a.declarations.get(pending).market;
  for (const market of a.markets.filter((x) => x.name === name)) {
    a.openOperation("marketplace remove", market);
    a.execute();
  }
  assert.ok(!a.declarations.has(pending));
  // The page of a marketplace's plugins names the marketplace's scope.
  a.go("market-plugins", { market: a.markets[0] });
  assert.match(f.text(), new RegExp(`‹ ${a.markets[0].name} \\[${a.markets[0].scope}\\]`));
  a.dispose();
});

test("a configuration that declares a record without a value takes the other one's value", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  // Local declares the marketplace and sets no autoupdate, so the Base value holds (LAYER-09).
  const m = a.markets.find((x) => x.name === "marketplace-01");
  m.layers = ["base", "local"];
  a.openOperation("marketplace autoupdate", m);
  a.target.local = false;
  a.execute();
  assert.equal(a.messages[0].text, "Enabled autoupdate for marketplace-01 in Base.");
  assert.equal(m.auto, true);
  assert.deepEqual(m.autoLayers, { base: true });
  // The same for a plugin that Local declares with no enabled value.
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["base", "local"];
  a.openOperation("disable", p);
  a.target.local = false;
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(a.messages[0].text, "Disabled formatter in Base.");
  assert.equal(p.enabled, false);
  a.dispose();
});

test("a fixed configuration gives the user's choice back, and a reinstall takes the new version", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  a.markets.push({
    ...a.markets.find((m) => m.name === p.market),
    scope: "project",
    layers: ["local"],
  });
  a.openOperation("install", [p]);
  assert.equal(a.target.local, false);
  a.target.scope = "project";
  a.render();
  assert.match(f.text(), /Configuration: Local/);
  assert.equal(a.target.local, true);
  a.target.scope = "user";
  a.render();
  assert.match(f.text(), /Configuration: \(x\) Base {2}\( \) Local/);
  assert.equal(a.target.local, false);
  a.back();
  // The form of a plugin whose new version needs Partial opens on its first choice.
  const held = a.pluginView(a.plugins.find((x) => x.name === "tool-11"));
  a.openOperation("install", held);
  a.render();
  assert.notEqual(a.text(a.activeItems[a.cursor]), "Install");
  a.back();
  a.reloadScopes.clear();
  a.openOperation("reinstall", a.pluginView(a.plugins.find((x) => x.name === "tool-10")));
  if (a.page === "operation") a.execute();
  assert.equal(a.messages[0].text, "Reinstalled tool-10: 1.0.0 → 1.1.0.");
  const record = a.installations.get("tool-10@marketplace-10:project");
  assert.equal(record.version, "1.1.0");
  assert.equal(record.updateAvailable, false);
  a.openOperation("reinstall", held);
  if (a.page === "operation") a.execute();
  assert.equal(
    a.messages[0].text,
    "Reinstalled tool-11: 1.0.0 → 2.0.0. Unsupported content left out; see Info.",
  );
  assert.equal(a.installations.get("tool-11@marketplace-11:user").partial, true);
  a.dispose();
});

test("a reset reloads only what it rebuilds, and a selection install keeps the cursor's place", () => {
  const e = fixture("empty", 100, 32),
    b = e.app;
  b.openOperation("marketplace add", "acme/tools");
  b.execute();
  b.reloadScopes.clear();
  b.openOperation("reset");
  b.target.scope = "user";
  assert.doesNotMatch(e.text(), /Reload after recovery/);
  b.execute();
  assert.equal(b.messages[0].text, "Reset User scope.");
  assert.equal(b.reloadScopes.size, 0);
  b.dispose();
  const f = fixture("mixed", 100, 32),
    a = f.app;
  for (let i = 0; i < 5; i++) f.key("down");
  f.key(" ");
  for (let i = 0; i < 4; i++) f.key("down");
  f.key(" ");
  const next = a.text(a.activeItems[a.cursor + 1]);
  f.key("i");
  f.key("end");
  f.key("enter");
  assert.match(a.messages[0].text, /^Installed 2 plugins\./);
  assert.equal(a.page, "root");
  assert.equal(a.text(a.activeItems[a.cursor]), next);
  a.dispose();
});

test("a plugin's configuration declares its marketplace too", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  const market = a.markets.find((m) => m.name === p.market && m.scope === "user");
  a.openOperation("install", p);
  a.target.local = true;
  a.execute();
  assert.deepEqual(a.layers(market), ["base", "local"]);
  a.reloadScopes.clear();
  // Base goes, and Local still declares the marketplace and its plugin: nothing is uninstalled.
  a.openOperation("marketplace remove", market);
  a.target.local = false;
  if (a.page !== "removal") a.go("removal", a.detail);
  assert.doesNotMatch(f.text(), /Will uninstall/);
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Removed marketplace marketplace-09 from Base. Local still declares it.",
  );
  assert.ok(a.installations.has("tool-09@marketplace-09:user"));
  assert.equal(a.reloadScopes.size, 0);
  a.dispose();
});

test("a bulk autoupdate flip leaves a Local entry without a value alone", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  a.openOperation("marketplace add", "acme/tools");
  a.execute();
  a.openOperation("marketplace add", "acme/tools");
  a.target.local = true;
  a.execute();
  assert.equal(
    a.messages[0].command,
    "/claude:plugin marketplace add acme/tools --scope user --local",
  );
  const m = a.markets[0];
  a.target = { scope: "user", local: false };
  a.go("market-auto", {});
  const flip = a.items().find((item) => /^Enable autoupdate/.test(a.text(item)));
  assert.equal(a.text(flip), "Enable autoupdate (1)");
  flip.run();
  assert.deepEqual(m.autoLayers, { base: true });
  assert.equal(m.auto, true);
  // The form of the marketplace opens on Base, which decides, and the flip there holds.
  a.openOperation("marketplace noautoupdate", m);
  assert.equal(a.target.local, false);
  a.execute();
  assert.equal(a.messages[0].text, "Disabled autoupdate for tools in Base.");
  assert.equal(m.auto, false);
  // Local only says so.
  a.target = { scope: "user", local: true };
  a.go("market-auto", {});
  a.items()
    .find((item) => /^Enable autoupdate/.test(a.text(item)))
    .run();
  assert.equal(a.messages[0].text, "Enabled autoupdate in User scope (Local).");
  a.dispose();
});

test("an uninstall that keeps the plugin installed changes nothing that runs", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.installations.get("formatter@marketplace-01:user");
  p.layers = ["base", "local"];
  p.enabledLayers = { base: false };
  p.enabled = false;
  a.reloadScopes.clear();
  a.go("plugin", { plugin: a.pluginView(p) });
  const before = a.items().map((item) => a.text(item));
  a.openOperation("uninstall", a.pluginView(p));
  a.target.local = false;
  if (a.page !== "removal") a.go("removal", a.detail);
  a.execute();
  assert.equal(a.messages[0].text, "formatter stays installed: uninstall it from Local too.");
  assert.equal(a.installations.get("formatter@marketplace-01:user").enabled, false);
  assert.equal(a.reloadScopes.size, 0);
  assert.equal(a.page, "plugin");
  assert.deepEqual(
    a.items().map((item) => a.text(item)),
    before,
  );
  // The configuration that is left enables it, so the change appears in Pending.
  assert.ok(a.pendingPlan("user").some(({ label }) => label === "Enable formatter@marketplace-01"));
  a.dispose();
});

test("the update form opens on its action, and a result's message opens its plugin", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const plain = a.pluginView(a.plugins.find((x) => x.name === "tool-10"));
  a.openOperation("update", plain);
  a.render();
  assert.equal(a.text(a.activeItems[a.cursor]), "Update");
  a.back();
  const partial = a.pluginView(a.plugins.find((x) => x.name === "tool-11"));
  a.openOperation("update", partial);
  a.render();
  assert.notEqual(a.text(a.activeItems[a.cursor]), "Update");
  a.back();
  a.openOperation("update", plain);
  a.execute();
  assert.equal(a.messages[0].error, false);
  a.go("message", { message: a.messages[0] });
  const labels = a.items().map((item) => a.text(item));
  assert.ok(labels.includes("Open plugin"));
  assert.ok(!labels.includes("Retry"));
  a.dispose();
});

test("an autoupdate flip writes a value only where it changes the value that applies", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  for (const [source, local] of [
    ["acme/both", false],
    ["acme/both", true],
    ["acme/loc", true],
  ]) {
    a.openOperation("marketplace add", source);
    a.target.local = local;
    a.execute();
  }
  const both = a.markets.find((m) => m.name === "both"),
    loc = a.markets.find((m) => m.name === "loc");
  a.openOperation("marketplace autoupdate", both);
  a.target.local = false;
  a.execute();
  assert.deepEqual(both.autoLayers, { base: true });
  // Local only: Base already gives `both` the value, so only `loc` takes one.
  a.target = { scope: "user", local: true };
  a.go("market-auto", {});
  a.items()
    .find((item) => a.text(item) === "Enable autoupdate (1)")
    .run();
  assert.deepEqual(both.autoLayers, { base: true });
  assert.deepEqual(loc.autoLayers, { local: true });
  // A Base without a value is off already: the flip there writes nothing and says so.
  both.autoLayers = { local: true };
  both.auto = true;
  a.openOperation("marketplace noautoupdate", both);
  a.target.local = false;
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Autoupdate for both is already off in Base. Local keeps it on.",
  );
  assert.deepEqual(both.autoLayers, { local: true });
  a.dispose();
});

test("a marketplace record that an install adds starts with autoupdate off", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  a.markets.find((m) => m.name === p.market && m.scope === "user").auto = true;
  a.openOperation("install", p);
  a.target.scope = "project";
  a.target.local = false;
  a.execute();
  assert.equal(a.markets.find((m) => m.name === p.market && m.scope === "project").auto, false);
  a.dispose();
});

test("a reinstall and an update leave the configuration difference in Pending", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const id = "formatter@marketplace-01:user";
  a.declarations.get(id).enabled = false;
  assert.ok(
    a.pendingPlan("user").some(({ label }) => label === "Disable formatter@marketplace-01"),
  );
  for (const op of ["reinstall", "update"]) {
    a.openOperation(op, a.pluginView(a.installations.get(id)));
    if (a.page === "operation") a.execute();
    assert.ok(
      a.pendingPlan("user").some(({ label }) => label === "Disable formatter@marketplace-01"),
      op,
    );
  }
  a.dispose();
});

test("the message of an add and of a one-plugin selection opens what it names", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const rows = () => a.items().map((item) => a.text(item));
  a.openOperation("marketplace add", "acme/tools");
  a.execute();
  a.go("message", { message: a.messages[0] });
  assert.ok(rows().includes("Open marketplace"));
  assert.ok(!rows().includes("Retry"));
  a.back();
  const p = a.plugins.find((x) => x.name === "tool-06");
  a.openOperation("install", [p]);
  a.execute();
  assert.equal(a.messages[0].text, "Installed tool-06.");
  a.go("message", { message: a.messages[0] });
  assert.ok(rows().includes("Open plugin"));
  a.dispose();
});

test("a removal question lists its plugins first and names no data that it leaves", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const market = a.markets.find((m) => m.name === "marketplace-01" && m.scope === "user");
  a.openOperation("marketplace remove", market);
  let lines = a.removalPlan().lines;
  assert.ok(lines.indexOf("Will uninstall:") !== -1);
  assert.ok(
    lines.indexOf("Will uninstall:") <
      lines.findIndex((line) => line.startsWith("Delete saved data")),
  );
  while (a.page !== "root") a.back();
  // Local declares the marketplace and its plugin too: a removal from Base uninstalls nothing.
  market.layers = ["base", "local"];
  a.installations.get("formatter@marketplace-01:user").layers = ["base", "local"];
  a.openOperation("marketplace remove", market);
  a.target.local = false;
  lines = a.removalPlan().lines;
  assert.ok(lines.includes("Will retain:"));
  assert.ok(!lines.some((line) => /Delete saved data|Dependency installations/.test(line)));
  a.dispose();
});

test("after an install from a plugin's page the cursor rests on Info", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-08");
  a.go("plugin", { plugin: a.pluginView(p) });
  a.openOperation("install", a.detail.plugin);
  a.execute();
  assert.equal(a.messages[0].text, "Installed tool-08.");
  assert.equal(a.page, "plugin");
  a.render();
  assert.equal(a.text(a.activeItems[a.cursor]), "Info");
  a.dispose();
});

test("the official marketplace has autoupdate on unless a configuration sets it off", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  a.openOperation("marketplace add", "anthropics/claude-plugins-official");
  a.execute();
  const m = a.markets.find((x) => x.name === "claude-plugins-official");
  assert.equal(m.auto, true);
  assert.deepEqual(a.layerValues(m, "auto"), {});
  // Local declares it too, with no value: Base decides, and a flip there holds.
  a.openOperation("marketplace add", "anthropics/claude-plugins-official");
  a.target.local = true;
  a.execute();
  a.openOperation("marketplace noautoupdate", m);
  assert.equal(a.target.local, false);
  a.execute();
  assert.equal(a.messages[0].text, "Disabled autoupdate for claude-plugins-official in Base.");
  assert.equal(m.auto, false);
  a.dispose();
});

test("a form on a record's page acts on that record and names its scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const user = a.markets.find((m) => m.name === "marketplace-09" && m.scope === "user");
  const project = { ...user, scope: "project", layers: ["base", "local"], auto: false };
  a.markets.push(project);
  a.go("market", { market: project });
  a.openOperation("marketplace autoupdate", project);
  assert.ok(!a.items().some((item) => item.choice && /^Scope/.test(a.text(item))));
  a.target.local = false;
  a.execute();
  assert.equal(a.detail.market, project);
  assert.equal(
    a.messages[0].text,
    "Enabled autoupdate for marketplace-09 in Base of Project scope.",
  );
  assert.equal(user.auto, false);
  // A result that carries a note names the scope too.
  a.setLayerValue(project, "auto", true, true);
  a.openOperation("marketplace noautoupdate", project);
  a.target.local = false;
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Disabled autoupdate for marketplace-09 in Base of Project scope. Local keeps it on.",
  );
  a.openOperation("marketplace remove", project);
  a.target.local = false;
  if (a.page !== "removal") a.go("removal", a.detail);
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Removed marketplace marketplace-09 from Base of Project scope. Local still declares it.",
  );
  a.dispose();

  const g = fixture("mixed", 100, 32),
    b = g.app;
  const record = b.installations.get("tool-11@marketplace-11:user");
  const twin = { ...structuredClone(record), scope: "project", updateAvailable: false };
  b.installations.set("tool-11@marketplace-11:project", twin);
  // The update of one record takes that record's facts, whichever page asked for it.
  b.go("plugin", { plugin: b.pluginView(twin, "project") });
  b.openOperation("update", b.pluginView(record, "user"));
  b.target.partial = true;
  b.execute();
  assert.equal(b.messages[0].text, "Updated tool-11 in User scope.");
  b.openOperation("update", b.pluginView(twin, "project"));
  if (b.page === "operation") b.execute();
  assert.equal(b.messages[0].text, "tool-11 in Project scope is already up to date.");
  b.dispose();
});

test("a removal from one configuration names what it uninstalled", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  a.openOperation("install", p);
  a.target.local = true;
  a.execute();
  const market = a.markets.find((m) => m.name === p.market && m.scope === "user");
  a.openOperation("marketplace remove", market);
  a.target.local = true;
  if (a.page !== "removal") a.go("removal", a.detail);
  a.execute();
  assert.equal(
    a.messages[0].text,
    "Removed marketplace marketplace-09 from Local and uninstalled tool-09. Base still declares it.",
  );
  a.dispose();
});

test("bulk marketplace update defaults to All even if only Project has marketplaces", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  a.openOperation("marketplace add", "acme/tools");
  a.target.scope = "project";
  a.execute();
  a.openOperation("marketplace update");
  assert.equal(a.target.scope, undefined);
  assert.match(f.text(), /❯ All/);
  a.dispose();
});

test("an update of marketplaces in a scope that has none says so", () => {
  const f = fixture("empty", 100, 32),
    a = f.app;
  a.openOperation("marketplace update");
  a.target.scope = "project";
  a.execute();
  assert.equal(a.messages[0].text, "Nothing to update: no marketplaces in Project scope.");
  assert.equal(a.messages[0].error, false);
  assert.equal(a.page, "root");
  a.dispose();
});

test("an uninstall that only removes a declaration offers no data option", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const record = a.installations.get("formatter@marketplace-01:user");
  const rows = () => a.items().map((item) => a.text(item));
  a.openOperation("uninstall", a.pluginView(record));
  assert.ok(rows().some((row) => row.endsWith("Keep data")));
  a.back();
  record.layers = ["base", "local"];
  a.openOperation("uninstall", a.pluginView(record));
  assert.ok(!rows().some((row) => /Keep data|Prune/.test(row)));
  a.dispose();
});

test("a marketplace removal names what it uninstalled", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const market = a.markets.find((m) => m.name === "marketplace-01" && m.scope === "user");
  a.openOperation("marketplace remove", market);
  if (a.page !== "removal") a.go("removal", a.detail);
  a.execute();
  assert.equal(a.messages[0].text, "Removed marketplace marketplace-01 and uninstalled formatter.");
  a.dispose();
});

test("a result of two rows shows whole on a plugin's page at the minimum size", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  const record = [...a.installations.values()].find((p) => p.name === "tool-10");
  a.go("plugin", { plugin: a.pluginView(record) });
  a.openOperation("disable", a.detail.plugin);
  if (a.page === "operation") a.execute();
  a.openOperation("update", a.detail.plugin);
  if (a.page === "operation") a.execute();
  const text = f.text();
  assert.match(text, /nothing\s+installed\./);
  for (const row of ["Enable plugin", "Update now", "Uninstall", "Info"])
    assert.ok(text.includes(row), row);
  assert.match(text, /Status: .*·.*Version:|Version:/);
  // Enter on a page that only reads does nothing.
  a.go("document", a.pluginInfo(a.detail.plugin));
  a.handleInput("\r");
  assert.equal(a.page, "document");
  a.dispose();
});

test("a marketplace's plugin list shows the records of its own scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const p = a.plugins.find((x) => x.name === "tool-09");
  a.openOperation("install", p);
  a.target.scope = "project";
  a.execute();
  const user = a.markets.find((m) => m.name === p.market && m.scope === "user"),
    project = a.markets.find((m) => m.name === p.market && m.scope === "project");
  a.go("market-plugins", { market: user });
  assert.match(f.text(), /\[ \] ○ tool-09/);
  a.back();
  a.go("market-plugins", { market: project });
  assert.match(f.text(), /● tool-09 \(installed\)\s+\[project\]/);
  a.dispose();
});

test("an update of a marketplace's plugins with nothing to do names the marketplace", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const market = a.markets.find((m) => m.name === "marketplace-11");
  a.openOperation("update", market);
  if (a.page === "operation") a.execute();
  assert.equal(a.messages[0].text, "Nothing updated for marketplace-11. Needs Partial: tool-11.");
  a.openOperation(
    "update",
    a.markets.find((m) => m.name === "marketplace-01"),
  );
  if (a.page === "operation") a.execute();
  assert.equal(a.messages[0].text, "The plugins of marketplace-01 are already up to date.");
  a.dispose();
});

test("Prune opens on the scope that holds a plugin, and its help names only its own flags", () => {
  const f = fixture("mixed", 60, 20),
    a = f.app;
  for (const id of [...a.installations.keys()])
    if (id.endsWith(":user")) a.installations.delete(id);
  a.openOperation("prune");
  assert.equal(a.target.scope, "project");
  a.back();
  a.go("command-help", { operation: "prune" });
  const text = f.text();
  assert.match(text, /Limits the command to one scope\./);
  assert.doesNotMatch(text, /Read |Base/);
  a.dispose();
});

test("an empty search field does not offer results that do not exist", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  a.statusFilters.clear();
  f.key("/");
  assert.match(f.text(), /No plugins match the filters/);
  assert.match(f.text(), /Esc back/);
  assert.doesNotMatch(f.text(), /Esc results/);
  f.key("x");
  f.key("enter");
  assert.match(f.text(), /No plugins match the filters/);
  a.dispose();
});

test("the message of a kept installation opens its plugin", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const record = a.installations.get("formatter@marketplace-01:user");
  record.layers = ["base", "local"];
  a.openOperation("uninstall", a.pluginView(record));
  a.target.local = false;
  if (a.page !== "removal") a.go("removal", a.detail);
  a.execute();
  assert.equal(a.messages[0].error, true);
  a.go("message", { message: a.messages[0] });
  const rows = a.items().map((item) => a.text(item));
  assert.ok(rows.includes("Open plugin"));
  assert.ok(!rows.includes("Retry"));
  a.dispose();
});

test("a selection from a marketplace's list installs into that marketplace's scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const user = a.markets.find((m) => m.name === "marketplace-01" && m.scope === "user");
  const project = { ...user, scope: "project", layers: ["base"] };
  a.markets.push(project);
  const p = a.plugins.find((x) => x.name === "formatter");
  a.switchTab(2);
  a.go("market-plugins", { market: project });
  a.selected.add(a.pluginId(p));
  a.openOperation("install", [p]);
  assert.equal(a.target.scope, "project");
  a.execute();
  // Both scopes hold formatter now, so the result says which one took it.
  assert.equal(a.messages[0].text, "Installed formatter in Project scope.");
  a.dispose();

  const g = fixture("mixed", 100, 32),
    b = g.app;
  b.openOperation("marketplace add", "example/marketplace-01");
  b.target.scope = "project";
  b.execute();
  assert.equal(b.messages[0].text, "Added marketplace marketplace-01 in Project scope.");
  // From a list of the other scope, an install names where it went.
  const q = b.plugins.find((x) => x.name === "tool-09");
  b.switchTab(2);
  b.go("market-plugins", { market: b.markets.find((m) => m.name === q.market) });
  b.openOperation("install", [q]);
  b.target.scope = "project";
  b.execute();
  assert.equal(b.messages[0].text, "Installed tool-09 in Project scope.");
  b.dispose();
});

test("a reinstall that finds only disabled plugins says what it covered", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const off = [...a.installations.values()].find((p) => p.enabled === false);
  a.openOperation(
    "reinstall",
    a.markets.find((m) => m.name === off.market && m.scope === off.scope),
  );
  if (a.page === "operation") a.execute();
  assert.equal(
    a.messages[0].text,
    `The installed plugins of ${off.market} are disabled: nothing reinstalled.`,
  );
  a.dispose();
});

test("Enable and Disable name the configuration where the record has both", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const record = a.installations.get("formatter@marketplace-01:user");
  record.layers = ["base", "local"];
  a.openOperation("disable", a.pluginView(record));
  a.target.local = true;
  a.execute();
  assert.equal(a.messages[0].text, "Disabled formatter in Local.");
  a.dispose();
});

test("command help names the scopes of a command, and Tab leaves an empty search field", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const help = (operation) => {
    a.go("command-help", { operation });
    const text = f.text();
    a.back();
    return text;
  };
  assert.match(help("apply"), /Works on both scopes/);
  assert.match(help("install"), /Works on User scope/);
  assert.match(help("update"), /Without a plugin name it works on both scopes/);
  assert.match(help("reset"), /both if neither does/);
  assert.match(help("autoapply").replace(/\s+/g, " "), /each matching file’s value/);
  assert.doesNotMatch(help("apply"), /Changes one scope/);
  f.key("up");
  assert.equal(a.editing, "query");
  a.handleInput("\t");
  assert.equal(a.tab, 1);
  a.dispose();
});

test("a narrow row keeps a plugin's name whole where the marketplace's name can give room", () => {
  const f = fixture("empty", 60, 20),
    a = f.app;
  a.openOperation("bootstrap");
  if (a.page === "operation") a.execute();
  while (a.page !== "root") a.back();
  a.switchTab(0);
  assert.match(f.text(), /frontend-design {2}@claude-plugins-o\S*… {2}\[user\]/);
  a.dispose();
});

test("a selection installs what it can and drops a plugin that the install finds unavailable", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const good = a.plugins.find((x) => x.name === "tool-09");
  const bad = a.plugins.find((x) => x.name === "tool-19");
  a.selected.add(a.pluginId(good)).add(a.pluginId(bad));
  a.openOperation("install", a.selection());
  a.execute();
  assert.equal(a.messages[0].text, "Installed tool-09. Unavailable: tool-19.");
  assert.equal(a.messages[0].error, false);
  assert.ok(a.installations.has("tool-09@marketplace-09:user"));
  assert.equal(a.selected.size, 0);
  assert.doesNotMatch(f.text(), /i install/);
  a.dispose();

  const g = fixture("mixed", 100, 32),
    b = g.app;
  const only = b.plugins.find((x) => x.name === "tool-19");
  b.selected.add(b.pluginId(only));
  b.openOperation("install", b.selection());
  b.execute();
  assert.equal(b.messages[0].text, "Nothing installed. Unavailable: tool-19.");
  assert.equal(b.page, "document");
  assert.match(g.text(), /Invalid plugin.json/);
  g.key("escape");
  assert.equal(b.messages[0].error, true);
  assert.equal(b.selected.size, 0);
  assert.equal(b.page, "root");
  b.dispose();
});

test("a refused add leaves the keyboard in the source field", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const add = (source) => {
    a.switchTab(2);
    a.render();
    f.key("\x0e");
    a.render();
    for (const c of source) a.handleInput(c);
    a.handleInput("\r");
    a.render();
  };
  add("acme/tools");
  add("other/tools");
  assert.match(f.text(), /Another marketplace named tools is added in User scope/);
  assert.equal(a.editing, "source");
  f.key("\x7f");
  f.key("\x7f");
  assert.equal(a.source, "other/too");
  a.dispose();
});

test("a marketplace declared in Local names its scope when both scopes record the name", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  for (const [scope, local] of [
    ["user", false],
    ["project", false],
    ["user", true],
  ]) {
    a.switchTab(2);
    a.openOperation("marketplace add", "acme/tools");
    a.target.scope = scope;
    a.target.local = local;
    a.execute();
    while (a.page !== "root") a.back();
  }
  assert.equal(a.messages[0].text, "Declared marketplace tools in Local of User scope.");
  a.dispose();
});

test("command help says which record a command takes without --scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  for (const operation of ["enable", "disable", "uninstall", "marketplace remove"]) {
    a.go("command-help", { operation });
    assert.match(f.text(), /Project record when there is one/, operation);
    a.back();
  }
  a.go("command-help", { operation: "marketplace update" });
  assert.match(f.text(), /Without a name it works on both scopes/);
  a.dispose();
});

test("an install of several rows names its scope when a row shows the other scope", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
  const picks = ["tool-06", "tool-09", "tool-17"].map((name) =>
    a.plugins.find((x) => x.name === name),
  );
  for (const p of picks) a.selected.add(a.pluginId(p));
  a.openOperation("install", a.selection());
  a.target.scope = "project";
  a.execute();
  assert.equal(a.messages[0].text, "Installed 3 plugins in Project scope.");
  a.dispose();
});

test("an install reports every skipped plugin and the destination of the original selection", () => {
  for (const [numbers, scope, text] of [
    [[5, 19], "user", "Needs Partial: tool-05. Unavailable: tool-19."],
    [[9, 19], "project", "Installed tool-09 in Project scope. Unavailable: tool-19."],
    [
      [5, 6, 19],
      "project",
      "Installed tool-06 in Project scope. Needs Partial: tool-05. Unavailable: tool-19.",
    ],
  ]) {
    const f = fixture(),
      a = f.app;
    for (const n of numbers) a.selected.add(a.pluginId(a.plugins[n]));
    a.installSelected();
    a.target.scope = scope;
    a.execute();
    const message = a.messages[0];
    assert.equal(message.text, text);
    assert.equal(message.error, !text.startsWith("Installed"));
    assert.equal(message.command.split("\n").length, numbers.length);
    assert.equal(a.reloadScopes.has(scope), !message.error);
    assert.deepEqual(
      a.selection().map((p) => p.name),
      numbers.includes(5) ? ["tool-05"] : [],
    );
    if (message.error) {
      assert.match(f.text(), /Selected plugins \(1\)/);
      a.target.partial = true;
      a.execute();
      assert.doesNotMatch(a.messages[0].command, /tool-19/);
      assert.equal(a.selected.size, 0);
    }
    a.dispose();
  }
});

test("inspection from a detail page removes an unavailable selection, even inside a batch", () => {
  for (const op of ["install", "info --fetch"]) {
    const f = fixture(),
      a = f.app;
    const bad = a.plugins[19];
    a.selected.add(a.pluginId(bad));
    a.installSelected();
    a.go("targets", a.detail);
    f.text();
    f.key("enter");
    a.openOperation(op, a.detail.plugin);
    if (a.page === "operation") a.execute();
    assert.equal(a.selected.size, 0);
    while (a.page !== "root") {
      assert.notEqual(a.page, "targets");
      assert.ok(a.stack.length);
      f.key("escape");
    }
    assert.doesNotMatch(f.text(), /i install/);
    a.dispose();
  }
});

test("a failed download leaves a remote selection intact until inspection succeeds", () => {
  const f = fixture("failure"),
    a = f.app;
  const bad = a.plugins[19];
  a.selected.add(a.pluginId(bad));
  a.installSelected();
  a.execute();
  assert.match(a.messages[0].text, /source unreachable/);
  assert.ok(bad.remote);
  assert.equal(a.selected.size, 1);
  a.execute();
  assert.equal(a.selected.size, 0);
  assert.ok(bad.blocked);
  a.dispose();
});

test("refused submissions from the Add button put the marker and keyboard on Source", () => {
  const f = fixture("mixed", 60, 20);
  f.tab(3);
  for (const k of ["add", "down", "end", "enter"]) f.key(k);
  assert.match(f.text(), /❯ Source:/);
  assert.match(f.text(), /Enter a marketplace source/);
  f.key("acme/tools");
  assert.doesNotMatch(f.text(), /Enter a marketplace source/);
  for (const k of ["enter", "add", "other/tools", "down", "end", "enter"]) f.key(k);
  assert.match(f.text(), /❯ Source: other\/tools/);
  f.key("x");
  assert.match(f.text(), /❯ Source: other\/toolsx/);
  assert.match(f.text(), /Another marketplace named tools/);
  f.key("enter");
  assert.match(f.text(), /Added marketplace toolsx/);
  f.app.dispose();
});

test("a release cannot confirm a cancelled question or act on a different control", () => {
  const f = fixture(),
    a = f.app;
  const mouse = (x, y, end) => f.key(`\x1b[<0;${x};${y}${end}`);
  mouse(6, 7, "M");
  mouse(17, 7, "m");
  assert.equal(a.page, "root");
  assert.equal(a.selected.size, 0);
  mouse(19, 4, "M");
  mouse(29, 4, "m");
  assert.equal(a.scopes.Browse, "all");
  for (const k of ["right", "enter", "down", "down", "down", "enter", "end", "enter"]) f.key(k);
  assert.equal(a.page, "removal");
  const y = rowOf(f, "Cancel") + 1;
  mouse(18, y, "M");
  f.key("escape");
  mouse(18, y, "m");
  assert.equal(a.page, "operation");
  assert.equal(a.messages.length, 0);
  assert.ok(a.installations.has("formatter@marketplace-01:user"));
  a.dispose();
});

test("extended keyboard reports run a shortcut once and leave pasted shortcuts as text", () => {
  const f = fixture();
  f.key("\x1b[13;1u");
  f.key("\x1b[13;1:3u");
  assert.equal(f.app.page, "plugin");
  f.key("escape");
  f.key("\x1b[32;1u");
  f.key("\x1b[32;1:3u");
  assert.equal(f.app.selected.size, 1);
  f.key("\x1b[105;1u");
  assert.equal(f.app.page, "operation");
  f.key("escape");
  f.key("\x1b[63;1u");
  assert.equal(f.app.page, "help");
  f.key("escape");
  f.key("\x1b[47;1u");
  assert.equal(f.app.query, "");
  f.key("\x1b[97;1u");
  f.key("\x1b[97;1:3u");
  f.key("\x1b[200~?\x1b[201~");
  assert.equal(f.app.query, "a?");
  f.app.dispose();
});

test("Pi mouse reports act only on a primary click and cancel a drag or resize", () => {
  const f = fixture();
  const send = (type, button = "left") => f.app.handleMouse({ type, button, x: 5, y: 6 });
  for (const button of ["middle", "right"]) {
    send("press", button);
    send("release", button);
    assert.equal(f.app.selected.size, 0);
  }
  send("press");
  send("drag");
  send("release");
  assert.equal(f.app.selected.size, 0);
  send("press");
  f.size.columns = 101;
  f.text();
  send("release");
  assert.equal(f.app.selected.size, 0);
  send("press");
  send("release");
  send("click");
  assert.equal(f.app.selected.size, 1);
  f.app.dispose();
});

test("the standalone launcher keeps terminal control sequences out of pipes", async () => {
  const { spawnSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const terminal = fileURLToPath(new URL("./terminal.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [terminal], { encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /interactive terminal/);
});

test("typing after Home clears the empty source prompt", () => {
  const f = fixture();
  f.tab(3);
  for (const k of ["add", "enter", "down", "home", "x"]) f.key(k);
  assert.match(f.text(), /❯ Source: x/);
  assert.doesNotMatch(f.text(), /Enter a marketplace source/);
  f.app.dispose();
});

test("the install shortcut and hidden count survive an empty or narrow result list", () => {
  for (const width of [60, 70, 80, 100]) {
    const f = fixture("mixed", width, 20);
    f.key(" ");
    for (const query of ["tool-09", "zzz"]) {
      f.key(query);
      f.key("enter");
      const footer = f.text().split("\n").at(-2);
      assert.match(footer, /i install 1 \(1 hidden\)/);
      assert.doesNotMatch(footer, /…/);
    }
    f.key("i");
    assert.equal(f.app.page, "operation");
    f.app.dispose();
  }
});

test("edits that join characters leave the caret after the new character", () => {
  const f = fixture("mixed", 60, 20);
  f.tab(3);
  for (const k of ["add", "🇨x🇦ab", "left", "left", "left", "\x7f"]) f.key(k);
  assert.match(f.text(), /Source: 🇨🇦ab/);
  f.key("\x1b[3~");
  assert.equal(f.app.source, "🇨🇦b");
  f.key("end");
  f.key("\x15");
  for (const k of ["👩👧ab", "left", "left", "left", "\u200d"]) f.key(k);
  assert.match(f.text(), /Source: 👩‍👧ab/);
  f.key("\x7f");
  assert.equal(f.app.source, "ab");
  f.app.dispose();
});

test("Partial filters lists and searches but gives consent on install and update", () => {
  const f = fixture();
  for (const operation of ["list", "search", "install", "update"]) {
    f.app.go("command-help", { operation });
    const partial = f.app.items().find((item) => item.label === "--partial");
    if (["list", "search"].includes(operation))
      assert.equal(partial.description, "Show partially available plugins");
    else assert.match(partial.description, /Allow unsupported components/);
    f.key("escape");
  }
  f.app.dispose();
});

test("update and reinstall help describe Local as a filter on the operation", () => {
  const f = fixture("mixed", 60, 20);
  for (const operation of ["update", "reinstall"]) {
    f.app.go("command-help", { operation });
    const first = f.text();
    if (operation === "update") assert.match(first, /Allow unsupported components/);
    f.key("end");
    const text = f.text().replace(/\s+/g, " ");
    assert.match(text, /--local .*Local/);
    assert.match(text, /dependencies/);
    assert.doesNotMatch(text, /Write to the local config/);
    f.key("escape");
  }
  f.app.dispose();
});

test("returning to Source immediately accepts absolute paths and editing keys", () => {
  for (const route of ["home", "previous", "up", "click"]) {
    const f = fixture("mixed", 60, 20);
    f.tab(3);
    f.key("add");
    const focus = () => {
      f.key("down");
      if (route === "click") click(f, 5, rowOf(f, "Source:"));
      else f.key(route);
    };
    focus();
    assert.equal(f.app.editing, "source", route);
    f.key("/");
    f.key("Users/abc");
    assert.equal(f.app.source, "/Users/abc");
    focus();
    f.key("\x7f");
    f.key("?");
    assert.equal(f.app.source, "/Users/ab?");
    f.app.dispose();
  }
});

test("a source with no marketplace name leaves the form ready for correction", () => {
  for (const scenario of ["empty", "mixed"]) {
    const f = fixture(scenario, 60, 20);
    const a = f.app;
    f.tab(3);
    const count = a.markets.length;
    f.key("add");
    for (const source of ["/", "///", "/marketplace.json", "/.git"]) {
      f.key("\x15");
      f.key(source);
      f.key("enter");
      assert.equal(a.markets.length, count);
      assert.equal(a.editing, "source");
      assert.match(f.text(), /Cannot determine the marketplace name/);
      assert.doesNotMatch(f.text(), /undefined/);
      assert.ok(a.messages[0].error);
    }
    f.key("\x15");
    f.key("/projects/tools/marketplace.json");
    f.key("enter");
    assert.equal(a.markets.length, count + 1);
    assert.match(f.text(), /Added marketplace tools\./);
    a.dispose();
  }
});

test("Retry restores the original Add form and its target when the source needs correction", () => {
  for (const [cols, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("failure", cols, rows);
    f.tab(3);
    for (const k of ["add", "/", "down", "left", "down", "right", "end", "enter", "escape"])
      f.key(k);
    const failure = f.app.messages[0];
    assert.match(failure.text, /source unreachable/);
    f.key("add");
    f.key("unrelated");
    f.key("escape");
    f.tab(5);
    f.key("enter");
    f.key("enter");
    assert.match(f.text(), /❯ Source: \//);
    assert.equal(f.app.source, "/");
    assert.equal(f.app.editing, "source");
    assert.equal(f.app.target.scope, "project");
    assert.ok(f.app.target.local);
    assert.equal(f.app.messages[0].command, failure.command);
    f.key("tmp/tools");
    f.key("enter");
    assert.match(f.text(), /Added marketplace tools/);
    assert.equal(
      f.app.messages[0].command,
      "/claude:plugin marketplace add /tmp/tools --scope project --local",
    );
    assert.equal(f.app.page, "root");
    assert.equal(f.app.tab, 4);
    f.app.dispose();
  }
});

test("a failed add loses Retry once its source is declared in that configuration", () => {
  const f = fixture("failure");
  f.tab(3);
  for (const k of ["add", "acme/tools", "enter", "escape"]) f.key(k);
  const failure = f.app.messages[0];
  f.tab(5);
  f.key("enter");
  f.key("enter");
  assert.equal(f.app.messages[0].text, "Added marketplace tools.");
  assert.equal(f.app.messages[0].command, failure.command);
  assert.equal(f.app.retryable(failure), false);
  f.app.dispose();
});

test("Ctrl+Y restores consecutive cuts and shares them between search and Source", () => {
  const f = fixture("mixed", 60, 20);
  const cutWord = "\x17",
    cutStart = "\x15",
    cutEnd = "\x0b",
    paste = "\x19";
  for (const k of ["/", "one two three", cutWord, cutWord]) f.key(k);
  assert.equal(f.app.query, "one ");
  assert.match(f.text(), /Ctrl\+Y paste deleted text/);
  f.key(paste);
  assert.equal(f.app.query, "one two three");
  f.key("enter");
  f.key(paste);
  assert.equal(f.app.editing, null);
  f.tab(3);
  f.key("add");
  f.key(paste);
  assert.equal(f.app.source, "two three");
  for (const k of [cutStart, "/tmp/no-dir-21", "left", "left", cutEnd]) f.key(k);
  assert.equal(f.app.source, "/tmp/no-dir-");
  f.key(paste);
  assert.equal(f.app.source, "/tmp/no-dir-21");
  f.key(cutStart);
  f.key(paste);
  assert.equal(f.app.source, "/tmp/no-dir-21");
  for (const k of ["left", cutEnd, cutStart, paste, paste]) f.key(k);
  assert.equal(f.app.source, "/tmp/no-dir-21/tmp/no-dir-21");
  f.app.dispose();
});

test("Ctrl+A/E/B/F move within fields unless a visible control owns the key", () => {
  const f = fixture("mixed", 60, 20);
  for (const k of ["right", "right", "add", "abcd", "\x02", "\x0b"]) f.key(k);
  assert.equal(f.app.source, "abc");
  for (const k of ["\x19", "\x01", "\x06", "X", "\x05", "Y"]) f.key(k);
  assert.equal(f.app.source, "aXbcdY");
  for (const k of ["escape", "/", "abc", "actions"]) f.key(k);
  assert.equal(f.app.page, "market-bulk");
  f.key("escape");
  f.tab(2);
  for (const k of ["/", "a👨‍👩‍👦b", "\x02", "\x02", "X", "\x05", "Y"]) f.key(k);
  assert.equal(f.app.query, "aX👨‍👩‍👦bY");
  f.key("escape");
  f.tab(1);
  f.key("/");
  f.key("filters");
  assert.equal(f.app.page, "filters");
  f.app.dispose();
});

test("modified arrows and Alt+B/F move between words in paths and searches", () => {
  for (const [left, right] of [
    ["\x1bb", "\x1bf"],
    ["\x1b[1;3D", "\x1b[1;3C"],
    ["\x1b[1;5D", "\x1b[1;5C"],
  ]) {
    const f = fixture();
    for (const k of ["/", "aa bb-cc/dd", left, "X", "home", "right", "right", right, "Y"]) f.key(k);
    assert.equal(f.app.query, "aa bbY-cc/Xdd");
    f.app.dispose();
  }
});

test("Alt cuts share Ctrl+Y and Ctrl+Delete removes a single grapheme", () => {
  const f = fixture();
  for (const k of ["right", "right", "add", "aa foo_bar.cc/dd"]) f.key(k);
  for (const stem of ["aa foo_bar.cc/", "aa foo_bar.", "aa foo_", "aa "]) {
    f.key("\x1b\x7f");
    assert.equal(f.app.source, stem);
  }
  f.key("\x19");
  assert.equal(f.app.source, "aa foo_bar.cc/dd");
  for (const k of ["home", "right", "right", "\x1bd"]) f.key(k);
  assert.equal(f.app.source, "aa_bar.cc/dd");
  f.key("\x19");
  f.key("home");
  f.key("right");
  f.key("right");
  f.key("\x1b[3;3~");
  assert.equal(f.app.source, "aa");
  f.key("\x19");
  f.key("home");
  f.key("right");
  f.key("right");
  f.key("\x1b[3;5~");
  assert.equal(f.app.source, "aafoo_bar.cc/dd");
  for (const k of ["\x15", "\x0b", "é_東京", "\x1b\x7f", "\x1b\x7f"]) f.key(k);
  assert.equal(f.app.source, "");
  f.key("\x19");
  assert.equal(f.app.source, "é_東京");
  f.app.dispose();
});

test("Alt+Y replaces only the most recent paste, cycling through earlier cuts", () => {
  const f = fixture("mixed", 60, 20);
  const cut = "\x15",
    paste = "\x19",
    cycle = "\x1by";
  for (const k of ["right", "right", "add", "alpha", cut, "beta", cut, cycle]) f.key(k);
  assert.equal(f.app.source, "");
  for (const k of ["../repo", "home", "right", "right", paste]) f.key(k);
  assert.equal(f.app.source, "..beta/repo");
  f.key(cycle);
  assert.equal(f.app.source, "..alpha/repo");
  f.key(cycle);
  assert.equal(f.app.source, "..beta/repo");
  f.key("s");
  f.key(cycle);
  assert.equal(f.app.source, "..betas/repo");
  f.key(paste);
  f.key("left");
  f.key(cycle);
  assert.equal(f.app.source, "..betasbeta/repo");
  f.app.dispose();
});

test("Shift with arrows, Home and End moves the caret without selecting text", () => {
  const f = fixture("mixed");
  for (const k of ["/", "aa dd", "\x1b[1;2D", "\x1b[1;2D", "Z"]) f.key(k);
  assert.equal(f.app.query, "aa Zdd");
  for (const k of ["\x1b[1;2H", "Y", "\x1b[1;2C", "X", "\x1b[1;2F", "W"]) f.key(k);
  assert.equal(f.app.query, "YaXa ZddW");
  f.app.dispose();
});

test("Shift keeps modified arrows moving by word", () => {
  for (const modifier of [4, 6]) {
    const f = fixture("mixed", 80, 24);
    for (const k of [
      "/",
      "aa bb-cc/dd",
      "\x1b[1;" + modifier + "D",
      "X",
      "home",
      "\x1b[1;" + modifier + "C",
      "Y",
    ])
      f.key(k);
    assert.equal(f.app.query, "aaY bb-cc/Xdd");
    f.app.dispose();
  }
});

test("Alt+Y preserves the neighbours of a paste that joined a grapheme", () => {
  const f = fixture();
  for (const k of ["/", "n", "\x15", "\u0301", "\x15", "a!", "left", "\x19"]) f.key(k);
  assert.equal(f.app.query, "a\u0301!");
  f.key("\x1by");
  assert.equal(f.app.query, "an!");
  f.key("\x19");
  assert.equal(f.app.query, "an\u0301!");
  f.app.dispose();
});

test("modified Home, End and deletion keys distinguish a character from a cut", () => {
  for (const modifier of [2, 3, 4, 5, 6, 7, 8]) {
    const f = fixture();
    for (const k of ["/", "aa bb", "\x1b[1;" + modifier + "H", "X"]) f.key(k);
    assert.equal(f.app.query, modifier !== 5 ? "Xaa bb" : "aa bbX");
    f.key("home");
    f.key("\x1b[3;" + modifier + "~");
    assert.equal(f.app.query, modifier === 5 ? "a bbX" : "aa bb");
    f.key("\x0b");
    f.key("aa bb-cc");
    f.key("\x1b[127;" + modifier + "u");
    assert.equal(f.app.query, modifier === 2 ? "aa bb-c" : "aa bb-");
    f.app.dispose();
  }
});

test("Ctrl+Y and Alt+Y share the ten latest cuts across fields", () => {
  const f = fixture("mixed", 60, 20);
  f.key("/");
  for (let n = 1; n <= 12; n++) {
    f.key("r" + n);
    f.key("\x15");
  }
  f.key("escape");
  f.tab(3);
  f.key("add");
  f.key("\x19");
  for (let step = 0; step < 21; step++) {
    assert.equal(f.app.source, "r" + (12 - (step % 10)));
    f.key("\x1by");
  }
  f.app.dispose();
});

test("Home and End work with both tmux and application-mode key sequences", () => {
  for (const [home, end] of [
    ["[1~", "[4~"],
    ["[H", "[F"],
    ["OH", "OF"],
    ["[7~", "[8~"],
  ]) {
    for (const path of [["/"], ["right", "right", "add"]]) {
      const f = fixture();
      for (const k of [...path, "abcd", "\x1b" + home, "X", "\x1b" + end, "Y"]) f.key(k);
      assert.equal(f.app[f.app.editing], "XabcdY");
      f.app.dispose();
    }
  }
});

test("blank clicks preserve the cut sequence and last paste in both input paths", () => {
  for (const pi of [false, true]) {
    const f = fixture();
    const click = (x, y) => {
      if (pi) {
        for (const type of ["press", "release"])
          f.app.handleMouse({ type, button: "left", x: x - 1, y: y - 1 });
      } else {
        for (const end of ["M", "m"]) f.key("\x1b[<0;" + x + ";" + y + end);
      }
    };
    for (const k of ["right", "right", "add", "xy", "\x15", "xz", "\x15", "\x19"]) f.key(k);
    click(70, 14);
    f.key("\x1by");
    assert.equal(f.app.source, "xy");
    for (const k of ["\x15", "one two three", "\x17"]) f.key(k);
    click(70, 14);
    f.key("\x17");
    f.key("\x19");
    assert.equal(f.app.source, "one two three");
    click(14, 7);
    assert.equal(f.app.editing, null);
    click(8, 6);
    assert.equal(f.app.editing, "source");
    f.key("\x1by");
    assert.equal(f.app.source, "one two three");
    f.app.dispose();
  }
});

test("Home and End accept numeric and letter forms in Source and search", () => {
  for (const [home, end, homeSuffix, endSuffix] of [
    [1, 4, "~", "~"],
    [7, 8, "~", "~"],
    [1, 1, "H", "F"],
  ]) {
    for (let modifier = 1; modifier <= 8; modifier++) {
      for (const path of [["/"], ["right", "right", "add"]]) {
        const f = fixture();
        for (const k of [
          ...path,
          "abcd",
          "\x1b[" + home + ";" + modifier + homeSuffix,
          "X",
          "\x1b[" + end + ";" + modifier + endSuffix,
          "Y",
        ])
          f.key(k);
        const moves = modifier < 5 || (f.app.editing === "query" && modifier > 5);
        assert.equal(f.app[f.app.editing], moves ? "XabcdY" : "abcdXY");
        f.app.dispose();
      }
    }
  }
});

test("Delete with Alt cuts to the end only in Source", () => {
  for (const route of [["/"], ["right", "right", "add"]]) {
    for (let m = 1; m <= 8; m++) {
      const f = fixture("mixed", 80, 24);
      for (const k of [...route, "aa/bbdd", "left", "left", "\x1b[3;" + m + "~", "X"]) f.key(k);
      const cut = f.app.editing === "source" && [3, 4, 7, 8].includes(m);
      assert.equal(f.app[f.app.editing], cut ? "aa/bbX" : "aa/bbXd");
      f.app.dispose();
    }
  }
});

test("resizing a marketplace keeps the same action when Info appears or disappears", () => {
  const f = fixture("mixed", 60, 20);
  const resize = (columns, rows) => {
    Object.assign(f.size, { columns, rows });
    return f.text();
  };
  for (const k of [
    "right",
    "right",
    "add",
    "owner/abcdefghijk1234567890abcdefghijk1234567890xyz",
    "enter",
    "enter",
    "down",
    "down",
  ])
    f.key(k);
  assert.match(f.text(), /❯ Update marketplace/);
  assert.match(resize(100, 32), /❯ Update marketplace/);
  f.key("enter");
  assert.match(f.app.messages[0].command, /marketplace update/);
  assert.match(resize(60, 20), /❯ Update marketplace/);
  f.key("up");
  assert.match(f.text(), /❯ Info/);
  f.key("enter");
  resize(100, 32);
  f.key("escape");
  assert.match(f.text(), /❯ Browse plugins/);
  f.key("end");
  resize(59, 19);
  assert.match(resize(60, 20), /❯ Remove marketplace/);
  f.key("enter");
  resize(100, 32);
  f.key("escape");
  assert.match(f.text(), /❯ Remove marketplace/);
  f.app.dispose();
});

test("one marketplace filter covers both scopes when they share a name", () => {
  const f = fixture("mixed", 60, 20);
  for (const k of [
    "right",
    "enter",
    "down",
    "down",
    "down",
    "down",
    "enter",
    "enter",
    "escape",
    "escape",
    "left",
    "filters",
    "marketplace-01",
    "enter",
  ])
    f.key(k);
  assert.match(f.text(), /❯ \[x\] marketplace-01 \[user, project\]/);
  assert.equal(f.app.activeItems.filter((i) => i.match).length, 1);
  f.key(" ");
  assert.ok(!f.app.selectedMarkets.has("marketplace-01"));
  f.key("escape");
  assert.match(f.text(), /❯ \[ \] marketplace-01 \[user, project\]/);
  f.key(" ");
  assert.ok(f.app.selectedMarkets.has("marketplace-01"));
  f.app.dispose();
});

test("a nested install never replaces the batch scope, configuration or options", () => {
  for (const [columns, rows] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows);
    for (const k of ["down", "down", " ", "down", " ", "i", " ", "down", " ", "down", " ", "down"])
      f.key(k);
    const target = { ...f.app.target };
    assert.ok(target.local && target.partial && target.map && target.scope === "project");
    for (const k of ["enter", "enter", "enter", "escape", "escape", "escape"]) f.key(k);
    assert.deepEqual(f.app.target, target);
    assert.match(f.text(), /❯ Selected plugins/);
    f.key("down");
    f.key("enter");
    const result = f.app.messages[0];
    assert.ok(!result.error);
    for (const command of result.command.split("\n")) {
      assert.match(command, /--scope project/);
      assert.match(command, /--local/);
      assert.match(command, /--partial/);
      assert.match(command, /--map-model/);
    }
    f.app.dispose();
  }
});

test("the marketplace search footer names the destination when no results match", () => {
  const f = fixture("mixed", 60, 20);
  f.key("filters");
  f.key("zzz");
  assert.match(f.text(), /↓ \/ Enter filters/);
  f.key("enter");
  assert.match(f.text(), /❯ \[ \] Installed/);
  f.app.dispose();
});

test("a smaller batch keeps the choices made before a nested install", () => {
  const f = fixture("mixed", 60, 20);
  for (const k of [
    "down",
    "down",
    " ",
    "down",
    " ",
    "i",
    " ",
    "down",
    " ",
    "down",
    " ",
    "down",
    "enter",
    "down",
    "enter",
    "enter",
    "enter",
    "escape",
    "escape",
  ])
    f.key(k);
  assert.match(f.text(), /❯ Selected plugins \(1\)/);
  assert.match(f.text(), /\(x\) Project/);
  assert.match(f.text(), /\(x\) Local/);
  f.key("down");
  f.key("enter");
  const result = f.app.messages[0];
  assert.ok(!result.error);
  assert.match(result.command, /tool-05.*--scope project.*--local.*--partial.*--map-model/);
  f.app.dispose();
});

test("fixture descriptions distinguish plugins without repeating the marketplace", () => {
  const f = fixture("mixed", 60, 20);
  assert.doesNotMatch(f.text(), /─{5}|Example plugin from/);
  for (const p of f.app.plugins) assert.ok(p.description && !p.description.includes(p.market));
  assert.equal(new Set(f.app.plugins.map((p) => p.description)).size, f.app.plugins.length);
  f.app.dispose();
});

test("removing the last marketplace retires its catalog and selection before another Bootstrap", () => {
  const f = fixture("empty", 60, 20);
  for (const k of [
    "enter",
    "enter",
    " ",
    "right",
    "right",
    "enter",
    "end",
    "enter",
    "right",
    "enter",
    "left",
    "left",
  ])
    f.key(k);
  assert.equal(f.app.markets.length, 0);
  assert.equal(f.app.plugins.length, 0);
  assert.equal(f.app.selected.size, 0);
  assert.doesNotMatch(f.text(), /Filters|Search plugins/);
  f.key("i");
  assert.equal(f.app.page, "root");
  f.key("enter");
  f.key("enter");
  assert.equal(f.app.plugins.length, 1);
  assert.match(f.text(), /1–1 of 1/);
  f.app.dispose();
});

test("removing one scope keeps the remaining catalog and eligible selections", () => {
  const f = fixture();
  const a = f.app,
    m = a.markets[6],
    p = a.plugins[6];
  a.markets.push({ ...m, scope: "user" });
  a.selected.add(a.pluginId(p));
  a.openOperation("marketplace remove", m);
  a.execute();
  assert.equal(a.plugins.find((x) => x.market === m.name).scope, "user");
  assert.equal(a.selection().length, 1);
  a.dispose();
});

test("a failed install cannot resurrect a removed catalog through Retry", () => {
  const f = fixture("failure");
  const a = f.app,
    m = a.markets[6],
    p = a.plugins[6];
  a.openOperation("install", p);
  a.execute();
  const failure = a.messages[0];
  assert.ok(a.retryable(failure));
  if (a.page === "operation") a.back();
  a.openOperation("marketplace remove", m);
  a.execute();
  assert.ok(!a.retryable(failure));
  a.go("message", { message: failure });
  assert.doesNotMatch(f.text(), /Retry|Open plugin/);
  a.dispose();
});

test("message actions keep focus through command wrapping and a nested page", () => {
  const f = fixture("mixed", 60, 20);
  for (const k of ["right", " ", "left", "left", "left", "enter"]) f.key(k);
  assert.match(f.text(), /❯ Open plugin/);
  f.size.columns = 100;
  assert.match(f.text(), /❯ Open plugin/);
  f.key("enter");
  assert.equal(f.app.page, "plugin");
  f.size.columns = 60;
  f.text();
  f.key("escape");
  assert.match(f.text(), /❯ Open plugin/);
  f.key("down");
  f.size.columns = 80;
  assert.match(f.text(), /❯ Dismiss message/);
  f.app.dispose();
});

test("returning from command help and resizing preserve the command under the cursor", () => {
  const f = fixture();
  f.key("?");
  f.key("end");
  for (const columns of [80, 60, 100]) {
    f.size.columns = columns;
    assert.match(f.text(), /❯ marketplace noautoupdate/);
    f.key("enter");
    f.size.columns = columns === 60 ? 100 : 60;
    f.text();
    f.key("escape");
    assert.match(f.text(), /❯ marketplace noautoupdate/);
  }
  f.app.dispose();
});

test("Add and Bootstrap reveal the right marketplace and keep compatible filters", () => {
  for (const [query, scope, add] of [
    ["marketplace-06", 1, true],
    ["abc", 2, true],
    ["marketplace-06", 1, false],
    ["claude", 2, false],
  ]) {
    const f = fixture("mixed", 60, 20);
    f.tab(3);
    for (let n = 0; n < scope; n++) f.key("scope");
    f.key(query);
    f.key("enter");
    if (add) {
      f.key("add");
      f.key("owner/abc");
    } else f.key("bootstrap");
    f.key("enter");
    assert.equal(f.app.scopes.Marketplaces, scope === 1 ? "all" : "user");
    assert.equal(f.app.query, query === "marketplace-06" ? "" : query);
    f.key("enter");
    assert.equal(f.app.detail.market.name, add ? "abc" : "claude-plugins-official");
    f.app.dispose();
  }
});

test("a duplicate declaration or second scope keeps a marketplace excluded from Browse", () => {
  const f = fixture("empty");
  for (const k of ["enter", "enter", "filters", "end", " ", "escape", "right", "right"]) f.key(k);
  for (const path of [["enter"], ["down", "left", "end", "enter"]]) {
    f.key("add");
    f.key("anthropics/claude-plugins-official");
    for (const k of path) f.key(k);
    assert.equal(f.app.selectedMarkets.size, 0);
  }
  assert.equal(f.app.markets.length, 2);
  f.app.dispose();
});

test("scope changes preserve visible Pending and Messages actions", () => {
  for (const [scenario, tab, keys, label] of [
    ["mixed", 4, [], /❯ Apply Project changes/],
    ["messages", 5, ["down", "down"], /❯ ✓ Plugin operation completed 3 /],
  ]) {
    const f = fixture(scenario, 60, 20);
    f.tab(tab);
    for (const k of keys) f.key(k);
    assert.match(f.text(), label);
    f.key("scope");
    assert.match(f.text(), label);
    f.app.dispose();
  }
});

test("an earlier Bootstrap failure cannot duplicate a marketplace after success", () => {
  const f = fixture("failure", 60, 20);
  for (const k of [
    "bootstrap",
    "enter",
    "escape",
    "bootstrap",
    "enter",
    "left",
    "left",
    "down",
    "enter",
  ])
    f.key(k);
  assert.match(f.text(), /Bootstrap failed/);
  assert.doesNotMatch(f.text(), /Retry/);
  const a = f.app,
    official = "claude-plugins-official";
  a.selectedMarkets.delete(official);
  a.openOperation("bootstrap");
  a.execute();
  assert.match(a.messages[0].text, /already added/);
  assert.equal(a.markets.filter((m) => m.name === official).length, 1);
  assert.equal(a.plugins.filter((p) => p.market === official).length, 1);
  assert.ok(!a.selectedMarkets.has(official));
  a.dispose();
});

test("retrying a removal asks again with the current consequences and Cancel selected", () => {
  const f = fixture("failure", 60, 20);
  for (const k of [
    "right",
    "right",
    "marketplace-06",
    "enter",
    "enter",
    "end",
    "enter",
    "right",
    "enter",
    "escape",
    "escape",
    "left",
    "left",
    "tool-06",
    "enter",
    "enter",
    "enter",
    "enter",
    "escape",
    "left",
    "left",
    "down",
    "enter",
    "down",
    "enter",
  ])
    f.key(k);
  assert.equal(f.app.page, "removal");
  assert.match(f.text(), /tool-06/);
  assert.equal(f.app.confirmRemoval, false);
  f.key("enter");
  assert.ok(f.app.installations.has("tool-06@marketplace-06:project"));
  f.app.dispose();
});

test("a failed selected install loses Retry after a later success", () => {
  const f = fixture("failure", 60, 20);
  for (const k of ["tool-06", "enter", " ", "i", "enter", "enter", "left", "left", "down", "enter"])
    f.key(k);
  assert.match(f.text(), /failed/);
  assert.doesNotMatch(f.text(), /Retry/);
  f.app.dispose();
});

test("a batch retries only the plugins still missing from the original configuration", () => {
  const f = fixture("failure");
  const a = f.app;
  a.openOperation("install", [a.plugins[6], a.plugins[8]]);
  a.execute();
  const failure = a.messages[0];
  assert.ok(a.retryable(failure));
  a.back();
  a.openOperation("install", a.plugins[6]);
  a.execute();
  a.openOperation("install", a.plugins[8]);
  a.target.local = true;
  a.execute();
  assert.ok(a.retryable(failure));
  a.go("message", { message: failure });
  a.render();
  a.activeItems.find((row) => a.text(row) === "Retry").run();
  assert.doesNotMatch(a.messages[0].command, /tool-06/);
  assert.match(a.messages[0].command, /tool-08.*--scope project/);
  assert.ok(!a.retryable(failure));
  a.dispose();
});

test("Retry opens a fresh uninstall or reset question and respects a removed layer", () => {
  for (const operation of ["uninstall", "reset"]) {
    const f = fixture("failure");
    const a = f.app;
    const subject =
      operation === "uninstall" ? a.installations.get("formatter@marketplace-01:user") : undefined;
    a.openOperation(operation, subject);
    a.go("removal", a.detail);
    a.execute();
    const m = a.messages[0];
    a.back();
    a.back();
    f.tab(5);
    a.go("message", { message: m });
    a.render();
    a.activeItems.find((row) => a.text(row) === "Retry").run();
    a.render();
    assert.equal(a.page, "removal");
    assert.equal(a.confirmRemoval, false);
    f.key("enter");
    assert.ok(a.installations.has("formatter@marketplace-01:user"));
    if (subject) {
      subject.layers = ["local"];
      assert.equal(a.retryable(m), false);
    }
    a.dispose();
  }
});

test("a failed disable cannot recreate a configuration that was uninstalled", () => {
  const f = fixture("failure", 60, 20);
  for (const k of [
    "right",
    " ",
    "enter",
    "down",
    "down",
    "down",
    "enter",
    "end",
    "enter",
    "right",
    "enter",
    "left",
    "formatter",
    "enter",
    "enter",
    "enter",
    "home",
    "down",
    " ",
    "end",
    "enter",
    "escape",
    "left",
    "left",
    "end",
    "enter",
  ])
    f.key(k);
  assert.match(f.text(), /Disable failed/);
  assert.doesNotMatch(f.text(), /Retry/);
  const p = f.app.installations.get("formatter@marketplace-01:user");
  assert.deepEqual(f.app.layers(p), ["local"]);
  f.app.dispose();
});

test("autoupdate Retry needs a matching declaration and an outstanding change", () => {
  const f = fixture("failure", 60, 20);
  for (const k of ["right", "right", "enter", "end", "up", "enter"]) f.key(k);
  const failure = f.app.messages[0];
  assert.ok(f.app.retryable(failure));
  const market = f.app.markets[0];
  market.layers = ["local"];
  assert.ok(!f.app.retryable(failure));
  market.layers = ["base"];
  for (const k of ["enter", "escape", "right", "right", "down", "enter"]) f.key(k);
  assert.match(f.text(), /autoupdate failed/);
  assert.doesNotMatch(f.text(), /Retry/);
  f.app.dispose();
});

test("a bulk autoupdate Retry disappears once all matching marketplaces agree", () => {
  const f = fixture("failure");
  const a = f.app;
  for (const k of ["right", "right", "actions", "end", "enter", "end", "enter"]) f.key(k);
  const failure = a.messages[0];
  assert.ok(a.retryable(failure));
  assert.doesNotMatch(f.text(), /Scope: \( \) Project/);
  f.key("enter");
  assert.ok(!a.retryable(failure));
  a.dispose();
});

test("failed recovery returns to Cancel and records only the affected scope", () => {
  const f = fixture("failure");
  const a = f.app;
  a.incompatibleScopes.add("project");
  for (const k of ["left", "down", "down", "enter", "enter", "right", "enter"]) f.key(k);
  assert.equal(a.confirmRemoval, false);
  assert.equal(a.messages[0].scope, "project");
  assert.equal(a.messages[0].command, "/claude:plugin reset");
  assert.equal(a.messages[0].intent.target.scope, undefined);
  f.key("enter");
  assert.equal(a.page, "operation");
  assert.equal(a.messages.length, 1);
  assert.ok(a.incompatibleScopes.has("project"));
  a.dispose();
});

test("confirming a retried Reset returns to Messages and keeps the result open", () => {
  const f = fixture("failure", 60, 20);
  for (const k of ["left", "down", "down"]) f.key(k);
  assert.match(f.text(), /❯ Reset/);
  for (const k of [
    "enter",
    "enter",
    "right",
    "enter",
    "escape",
    "escape",
    "left",
    "enter",
    "enter",
    "right",
    "enter",
  ])
    f.key(k);
  assert.equal(f.closed(), false);
  assert.equal(f.app.page, "root");
  assert.match(f.text(), /❯ ✓ Reset Project and User/);
  f.app.dispose();
});

test("Open plugin in an earlier message reads the latest catalog inspection", () => {
  const f = fixture("failure", 60, 20);
  for (const k of [
    "tool-19",
    "enter",
    "enter",
    "enter",
    "enter",
    "escape",
    "escape",
    "left",
    "left",
    "enter",
    "down",
    "enter",
    "escape",
    "end",
    "enter",
    "enter",
  ])
    f.key(k);
  assert.match(f.text(), /Status: +⊘ unavailable/);
  assert.doesNotMatch(f.text(), /❯ Install/);
  f.app.dispose();
});

test("Apply installs pending records without rolling back an unrelated update", () => {
  const f = fixture("mixed", 80, 24);
  for (const k of ["right", "down", "enter", "down", "enter", "enter", "escape", "right", "right"])
    f.key(k);
  assert.match(f.text(), /Install formatter/);
  const a = f.app;
  const id = "tool-10@marketplace-10:project";
  assert.equal(a.installations.get(id).version, "1.1.0");
  for (const k of ["enter", "left", "left", "tool-10", "enter", "enter"]) f.key(k);
  assert.match(f.text(), /Version: +1\.1\.0/);
  assert.doesNotMatch(f.text(), /upgradable/);
  assert.ok(a.installations.has("formatter@marketplace-01:project"));
  assert.ok(a.marketIn(a.plugins[1], "project"));
  f.app.dispose();
});

test("applying a pending disable preserves the latest version and components", () => {
  const f = fixture();
  const a = f.app;
  const id = "tool-11@marketplace-11:user";
  a.declarations.get(id).enabled = false;
  a.openOperation("update", a.pluginView(a.plugins[11], "user"));
  a.target.partial = true;
  a.execute();
  const before = structuredClone(a.installations.get(id));
  assert.equal(before.version, "2.0.0");
  a.applyScope("user");
  const after = a.installations.get(id);
  assert.equal(after.enabled, false);
  assert.equal(after.version, before.version);
  assert.equal(after.partial, before.partial);
  assert.deepEqual(after.components, before.components);
  assert.equal(a.pendingPlan("user").length, 0);
  f.app.dispose();
});

test("long marketplace names leave room for scope in lists and configuration on details", () => {
  const source = "owner/this-is-a-long-name-but-a-plausible-name-for-an-internal-tools-marketplace";
  const f = fixture("empty", 60, 20);
  for (const k of [
    "right",
    "right",
    "enter",
    source,
    "down",
    "down",
    " ",
    "end",
    "enter",
    "add",
    source,
    "down",
    " ",
    "end",
    "enter",
  ])
    f.key(k);
  assert.match(f.text(), /… \[project\]/);
  assert.match(f.text(), /… \[user\]/);
  f.key("enter");
  assert.match(f.text(), /‹ this-.*… \[project\]/);
  for (const k of ["escape", "down", "enter"]) f.key(k);
  assert.match(f.text(), /‹ this-.*… \[user\] \(Local\)/);
  f.key("enter");
  assert.match(f.text(), /‹ this-.*… \[user\]/);
  for (const k of ["escape", "down", "enter"]) f.key(k);
  assert.match(f.text(), /\[user\] \(Local\)/);
  assert.ok(f.app.detail.paragraphs[0].includes(source.slice(6)));
  f.app.dispose();
});

test("a bracketed paste with a trailing line ending fills a field without submitting", () => {
  for (const suffix of ["\r", "\n", "\r\n", "\n\n"]) {
    const f = fixture("mixed", 60, 20);
    const paste = (text) => f.key("\x1b[200~" + text + "\x1b[201~");
    paste("review-kit" + suffix);
    assert.equal(f.app.query, "review-kit");
    f.key("escape");
    f.key("escape");
    f.tab(3);
    f.key("add");
    paste("owner/repo-xyz" + suffix);
    assert.equal(f.app.source, "owner/repo-xyz");
    paste("second\nline");
    assert.equal(f.app.source, "owner/repo-xyz");
    assert.equal(f.app.editing, "source");
    assert.equal(f.app.messages.length, 0);
    f.app.dispose();
  }
});

test("a blocked install shows the inspection failure immediately and removes the install action", () => {
  for (const [w, h] of [
    [60, 20],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", w, h);
    for (const k of ["tool-19", "enter", "enter", "enter", "enter"]) f.key(k);
    assert.match(f.text(), /cannot be installed/);
    assert.match(f.text(), /Invalid plugin.json/);
    assert.equal(f.app.page, "document");
    assert.ok(f.app.activeItems.every((item) => item.readOnly));
    f.key("enter");
    assert.equal(f.app.messages.length, 1);
    f.key("escape");
    assert.equal(f.app.page, "plugin");
    assert.doesNotMatch(f.text(), /❯ Install/);
    f.app.dispose();
  }
});

test("installing into Local preserves a pending Base declaration and its marketplace", () => {
  const f = fixture("mixed", 60, 20);
  for (const k of [
    "right",
    "enter",
    "down",
    "down",
    "down",
    "down",
    "enter",
    "home",
    " ",
    "end",
    "enter",
    "escape",
    "home",
    "enter",
    "down",
    "down",
    "down",
    "enter",
  ])
    f.key(k);
  const a = f.app;
  const id = "formatter@marketplace-01:project";
  const market = a.markets.find((m) => m.name === "marketplace-01" && m.scope === "project");
  for (const record of [a.installations.get(id), a.declarations.get(id), market])
    assert.deepEqual(a.layers(record), ["base", "local"]);
  assert.match(f.text(), /Configuration: .*Base.*Local/);
  for (const k of ["right", "end", "enter"]) f.key(k);
  assert.doesNotMatch(f.text(), /Delete saved plugin data/);
  f.key("right");
  f.key("enter");
  assert.deepEqual(a.layers(a.installations.get(id)), ["base"]);
  assert.deepEqual(a.layers(a.declarations.get(id)), ["base"]);
  f.app.dispose();
});

test("removing the last row retires searches that lost their fields", () => {
  const f = fixture("empty", 60, 20);
  for (const k of [
    "enter",
    "enter",
    "enter",
    "enter",
    "enter",
    "escape",
    "right",
    "frontend",
    "enter",
    "enter",
    "down",
    "down",
    "down",
    "enter",
    "end",
    "enter",
    "right",
    "enter",
  ])
    f.key(k);
  assert.equal(f.app.installations.size, 0);
  assert.equal(f.app.query, "");
  assert.match(f.text(), /No plugins installed/);
  assert.doesNotMatch(f.text(), /clears the search/);
  f.key("escape");
  assert.ok(f.closed());

  const g = fixture("empty", 60, 20);
  for (const k of [
    "enter",
    "enter",
    "right",
    "right",
    "official",
    "enter",
    "enter",
    "end",
    "enter",
    "right",
    "enter",
  ])
    g.key(k);
  assert.equal(g.app.markets.length, 0);
  assert.equal(g.app.query, "");
  g.app.dispose();
});
