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
    text: () => app.render().map(stripTerminalSequences).join("\n"),
    closed: () => closed,
  };
}
test("all history is reachable at every terminal height without scrollback", () => {
  for (const rows of [16, 24, 32, 40]) {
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
    click = (x, y, b = 0) => f.key(`\x1b[<${b};${x + 1};${y + 1}M`);
  const size = a.capacity;
  click(a.width - 4, a.listTop + a.listHeight - 1);
  assert.equal(a.offset, 1);
  f.key("next");
  assert.equal(a.offset, size + 1);
  f.key("previous");
  assert.equal(a.offset, 1);
  click(a.width - 4, a.listTop);
  assert.equal(a.offset, 0);
  click(a.width - 4, a.listTop + a.thumbStart);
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
  f.app.openOperation("install", f.app.plugins[0]);
  f.size.columns = 44;
  f.app.render();
  assert.match(f.text(), /User \(all projects\)/);
  assert.ok(f.app.render().every((l) => visibleWidth(l) <= 44));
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
  f.key("down");
  f.key("right");
  assert.equal(f.app.target.local, true);
  assert.equal(f.app.cursor, 1);
  assert.equal(f.app.target.scope, "user");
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
  f.key("f");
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
      f.app.scopes[["Browse", "Installed", "Marketplaces", "Changes", "Messages"][tab]],
      "all",
    );
  }
  f.app.switchTab(2);
  f.app.render();
  assert.ok(f.app.activeControls.some((c) => f.app.text(c) === "Bootstrap"));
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
  assert.equal(f.app.installations.has("review-kit@community-tools:user"), false);
  f.app.target.partial = true;
  f.app.execute();
  assert.equal(f.app.installations.has("review-kit@community-tools:user"), true);
  assert.equal(f.closed(), false);
  assert.match(f.text(), /Reload now/);
  f.key("r");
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
    p = f.app.plugins[0];
  const initialCount = f.app.installations.size;
  f.app.openOperation("install", p);
  f.app.target.partial = true;
  f.app.execute();
  f.app.openOperation("install", p);
  f.app.target.scope = "project";
  f.app.target.partial = true;
  f.app.execute();
  assert.equal(f.app.installations.size, initialCount + 2);
  f.app.openOperation("uninstall", f.app.pluginView(p, "user"));
  f.app.execute();
  assert.ok(f.app.installations.has("review-kit@community-tools:project"));
  assert.ok(!f.app.installations.has("review-kit@community-tools:user"));
  f.app.openOperation("uninstall", f.app.pluginView(p, "project"));
  f.app.target.scope = "user";
  f.app.execute();
  assert.equal(f.app.messages[0].error, true);
  assert.ok(f.app.installations.has("review-kit@community-tools:project"));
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
  assert.ok(!f.app.installations.has("review-kit@community-tools:user"));
  f.app.go("message", { message });
  f.app.render();
  f.app.activeItems.find((i) => f.app.text(i) === "Retry").run();
  assert.ok(f.app.installations.get("review-kit@community-tools:user").local);
  assert.equal(f.app.messages[0].error, false);
  f.app.dispose();
});
test("batch installs emit one valid command per plugin; marketplace bulk targets use @", () => {
  const f = fixture();
  f.app.openOperation("install", [f.app.plugins[20], f.app.plugins[21]]);
  f.app.execute();
  assert.equal(f.app.messages[0].error, false);
  assert.deepEqual(f.app.messages[0].command.split("\n"), [
    "/claude:plugin install tool-20@marketplace-20 --scope user",
    "/claude:plugin install tool-21@marketplace-21 --scope user",
  ]);
  f.app.openOperation("fetch", f.app.markets[4]);
  f.app.execute();
  assert.match(f.app.messages[0].command, /fetch @marketplace-04/);
  f.app.dispose();
});
test("installed and unavailable entries cannot be selected for batch install", () => {
  const f = fixture();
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
  f.app.openOperation("import", undefined, true);
  f.app.execute();
  assert.deepEqual(f.app.pending, ["project", "user"]);
  assert.equal(f.app.messages[0].command, "/claude:plugin import");
  f.app.openOperation("apply", undefined, true);
  f.app.execute();
  assert.deepEqual(f.app.pending, []);
  assert.deepEqual([...f.app.reloadScopes], ["project", "user"]);
  assert.equal(f.app.messages[0].command, "/claude:plugin apply");
  f.app.dispose();
});

test("radio clicks select the displayed value, including wrapped scope options", () => {
  const f = fixture();
  const clickText = (text) => {
    const lines = f.text().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    assert.ok(y >= 0, `Missing choice: ${text}`);
    const x = lines[y].indexOf(text);
    f.key(`\x1b[<0;${x + 1};${y + 1}M`);
  };
  clickText("All");
  assert.equal(f.app.scopes.Browse, "all");
  clickText("User");
  assert.equal(f.app.scopes.Browse, "user");
  clickText("Project");
  assert.equal(f.app.scopes.Browse, "project");
  assert.match(f.text(), /Enter\/Space next choice/);
  f.app.openOperation("install", f.app.plugins[4]);
  f.size.columns = 44;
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

test("browsing a marketplace clears unrelated Browse filters", () => {
  const f = fixture();
  f.app.query = "review";
  f.app.scopes.Browse = "project";
  f.app.statusFilters.add("installed");
  f.app.switchTab(2);
  f.app.go("market", { market: f.app.markets[5] });
  f.app.render();
  f.app.activeItems.find((item) => f.app.text(item) === "Browse plugins").run();
  f.app.render();
  assert.equal(f.app.query, "");
  assert.equal(f.app.scopes.Browse, "all");
  assert.equal(f.app.activeItems.length, 1);
  assert.match(f.text(), /tool-05/);
  f.app.dispose();
});

test("clicking a checkbox toggles selection without opening plugin details", () => {
  const f = fixture();
  const y = f.app.listTop + 1;
  f.key(`\x1b[<0;6;${y}M`);
  assert.equal(f.app.page, "root");
  assert.equal(f.app.selected.size, 1);
  f.key(`\x1b[<0;6;${f.app.listTop + 1}M`);
  assert.equal(f.app.selected.size, 0);
  f.key(`\x1b[<0;12;${f.app.listTop + 1}M`);
  assert.equal(f.app.page, "plugin");
  f.app.dispose();
});

test("focused search Escape clears then returns to results; list Escape closes", () => {
  for (const query of ["review", "nothing-matches-this-query"]) {
    const f = fixture("mixed", 44, 16);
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
  f.key("escape");
  assert.equal(f.closed(), true);
});

test("full plugin details remain readable through paging and resize", () => {
  for (const [columns, rows] of [
    [44, 16],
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
  a.openOperation("uninstall", p);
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
  assert.match(f.text(), /1 installed/);
  a.openOperation("marketplace remove", m);
  a.go("removal", a.detail);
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
    actions[0].run();
    a.execute();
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
  a.openOperation("marketplace autoupdate", market);
  a.target.scope = "user";
  assert.match(a.header(), /Disable autoupdate/);
  assert.ok(a.items().some((item) => a.text(item) === "Disable autoupdate"));
  a.execute();
  assert.equal(userMarket.auto, false);
  assert.equal(market.auto, false);
  assert.match(a.messages[0].command, /marketplace noautoupdate community-tools --scope user/);
  a.installations.set(`${a.pluginId(p)}:project`, { ...p, scope: "project", enabled: false });
  a.openOperation("disable", p);
  a.target.scope = "project";
  assert.match(a.header(), /Enable/);
  a.execute();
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
  assert.equal(menu.length, 2);
  assert.ok(menu.some((item) => a.text(item).includes("both scopes")));
  menu.find((item) => a.text(item) === "Autoupdate · all marketplaces").run();
  const labels = () =>
    a
      .items()
      .map((item) => a.text(item))
      .filter((label) => /^(Enable|Disable) autoupdate/.test(label));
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
  assert.deepEqual(labels(), ["Disable autoupdate (15)"]);
  a.target.scope = "project";
  assert.deepEqual(labels(), ["Enable autoupdate (16)"]);
  a.markets = a.markets.filter((m) => m.scope !== "project");
  assert.deepEqual(labels(), []);
  assert.ok(a.items().some((item) => a.text(item) === "No marketplaces in this scope"));
  a.dispose();
});

test("selection actions omit no-ops and Autoapply remains one scope-aware toggle", () => {
  const f = fixture(),
    a = f.app;
  a.go("filters");
  const labels = () => a.items().map((item) => a.text(item));
  assert.ok(!labels().includes("Select all marketplaces"));
  assert.ok(labels().includes("Clear marketplace selection"));
  a.selectedMarkets.delete(a.markets[0].name);
  assert.ok(labels().includes("Select all marketplaces"));
  assert.ok(labels().includes("Clear marketplace selection"));
  a.selectedMarkets.clear();
  assert.ok(labels().includes("Select all marketplaces"));
  assert.ok(!labels().includes("Clear marketplace selection"));
  a.target = { scope: "user", local: false };
  a.go("autoapply");
  const toggle = () => a.items().find((item) => /Autoapply/.test(a.text(item)));
  assert.equal(a.text(toggle()), "[ ] Autoapply");
  toggle().run();
  assert.equal(a.text(toggle()), "[x] Autoapply");
  a.target.local = true;
  assert.equal(a.text(toggle()), "[x] Autoapply");
  assert.match(toggle().description, /Not set here.*Effective: on/);
  toggle().run();
  assert.equal(a.text(toggle()), "[ ] Autoapply");
  assert.equal(a.autoapply["user:true"], false);
  assert.equal(a.autoapply["user:false"], true);
  a.target.local = false;
  toggle().run();
  assert.equal(a.text(toggle()), "[ ] Autoapply");
  a.dispose();
});

test("root views use tabs as headings and keep feedback above navigation", () => {
  for (const [columns, rows] of [
    [44, 16],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows),
      a = f.app;
    for (const [tab, name] of [
      "Browse",
      "Installed",
      "Marketplaces",
      "Changes",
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
      const navigation = lines.findIndex((line) => /\d+–\d+ of \d+|0 items/.test(line));
      assert.ok(feedback >= 0 && feedback < navigation);
      assert.match(lines.at(-1), /Esc close/);
      if (tab < 3) {
        assert.match(f.text(), /⌕ Search (plugins|marketplaces)…/);
        assert.doesNotMatch(f.text(), /type \/ to search/);
        assert.equal((f.text().match(/\/ search/g) || []).length, 1);
      }
    }
    a.dispose();
  }
});

test("plugin summaries stay one line and align with names across every status", () => {
  const f = fixture("mixed", 100, 32),
    a = f.app;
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
  const f = fixture("mixed", 44, 16),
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
  assert.ok(a.listHeight >= 3);
  assert.match(f.text(), /Info/);
  a.dispose();
});

test("message and marketplace full text remain reachable from useful actions", () => {
  const f = fixture("mixed", 44, 16),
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
  assert.match(f.text(), /source-end/);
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
  a.items()
    .find((item) => a.text(item) === "Fetch")
    .run();
  a.execute();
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
  a.openOperation("fetch", a.markets[1]);
  assert.match(a.header(), /^Fetch/);
  assert.equal(a.target.scope, "user");
  a.target.scope = "project";
  assert.ok(a.items().some((item) => a.text(item) === "No sources need fetching in this scope"));
  assert.ok(!a.items().some((item) => /^Fetch$/.test(a.text(item))));
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.plugins[2].remote, true);
  warm.sourceType = "path";
  a.target.scope = "user";
  a.go("bulk");
  assert.ok(a.items().some((item) => a.text(item) === "Fetch plugins · one scope"));
  a.openOperation("fetch");
  assert.equal(a.target.scope, "project");
  assert.match(a.header(), /^Fetch/);
  a.execute();
  assert.equal(a.plugins[2].remote, false);
  assert.equal(a.messages[0].text, "Fetch completed.");
  a.dispose();
});

test("logo stays in the header across tabs and body content", () => {
  for (const [columns, rows] of [
    [44, 16],
    [80, 24],
    [100, 32],
  ]) {
    const f = fixture("mixed", columns, rows),
      a = f.app;
    const check = (expected) => {
      const lines = f.text().split("\n");
      const header = lines.slice(0, 3).map((line, row) => line.includes(a.logo[row]));
      assert.equal(header[0], true);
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
  const f = fixture("mixed", 44, 16),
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
  const f = fixture("mixed", 44, 16),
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
