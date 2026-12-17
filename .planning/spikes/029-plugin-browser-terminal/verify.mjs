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
      f.app.scopes[["Search", "Installed", "Marketplaces", "Changes", "Messages"][tab]],
      "all",
    );
  }
  f.app.switchTab(2);
  f.app.render();
  assert.ok(f.app.activeControls.some((c) => f.app.text(c) === "Add official marketplace"));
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
  f.app.openOperation("install", p);
  f.app.target.partial = true;
  f.app.execute();
  f.app.openOperation("install", p);
  f.app.target.scope = "project";
  f.app.target.partial = true;
  f.app.execute();
  assert.equal(f.app.installations.size, 3);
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
  f.app.openOperation("install", [f.app.plugins[4], f.app.plugins[5]]);
  f.app.execute();
  assert.deepEqual(f.app.messages[0].command.split("\n"), [
    "/claude:plugin install tool-04@marketplace-04 --scope user",
    "/claude:plugin install tool-05@marketplace-05 --scope user",
  ]);
  f.app.openOperation("fetch", f.app.markets[4]);
  f.app.execute();
  assert.match(f.app.messages[0].command, /fetch @marketplace-04/);
  f.app.dispose();
});
test("installed and unavailable entries cannot be selected for batch install", () => {
  const f = fixture();
  f.app.activeItems[1].select();
  f.app.activeItems[3].select();
  assert.equal(f.app.selected.size, 0);
  f.app.activeItems[4].select();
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
  assert.equal(f.app.scopes.Search, "all");
  clickText("User");
  assert.equal(f.app.scopes.Search, "user");
  clickText("Project");
  assert.equal(f.app.scopes.Search, "project");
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
  f.key("escape");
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
  for (const item of f.app.activeItems.slice(4)) item.select();
  f.app.query = "tool-04";
  f.app.render();
  f.key("i");
  assert.match(f.text(), /Install · 27 plugins/);
  const review = f.app.activeItems.find(
    (item) => f.app.text(item) === "Review selected plugins (27)",
  );
  assert.ok(review);
  f.app.target.local = true;
  review.run();
  f.app.render();
  assert.equal(f.app.activeItems.length, 27);
  assert.match(f.text(), /tool-04@marketplace-04/);
  f.key("end");
  assert.match(f.text(), /tool-30@marketplace-30/);
  f.key("escape");
  assert.equal(f.app.page, "operation");
  assert.equal(f.app.target.local, true);
  assert.equal(f.app.detail.subject.length, 27);
  assert.ok(f.app.activeItems.some((item) => f.app.text(item) === "Install 27 plugins"));
  f.app.dispose();
});

test("browsing a marketplace clears unrelated Search filters", () => {
  const f = fixture();
  f.app.query = "review";
  f.app.scopes.Search = "project";
  f.app.statusFilters.add("installed");
  f.app.switchTab(2);
  f.app.go("market", { market: f.app.markets[5] });
  f.app.render();
  f.app.activeItems.find((item) => f.app.text(item) === "Browse plugins").run();
  f.app.render();
  assert.equal(f.app.query, "");
  assert.equal(f.app.scopes.Search, "all");
  assert.equal(f.app.activeItems.length, 1);
  assert.match(f.text(), /tool-05/);
  f.app.dispose();
});

test("clicking a checkbox toggles selection without opening plugin details", () => {
  const f = fixture();
  const y = f.app.listTop + 1;
  f.key(`\x1b[<0;4;${y}M`);
  assert.equal(f.app.page, "root");
  assert.equal(f.app.selected.size, 1);
  f.key(`\x1b[<0;4;${f.app.listTop + 1}M`);
  assert.equal(f.app.selected.size, 0);
  f.key(`\x1b[<0;12;${f.app.listTop + 1}M`);
  assert.equal(f.app.page, "plugin");
  f.app.dispose();
});
