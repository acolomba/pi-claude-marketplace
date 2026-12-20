/** Regression cases from the independent Claude/Pi alignment review. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { stripTerminalSequences } from "@earendil-works/pi-tui";
import { BrowserPrototype } from "./terminal.mjs";
import { supportStatus } from "./support.mjs";

function fixture(t, columns = 80, rows = 24) {
  const app = new BrowserPrototype(
    () => app.render(),
    () => {},
    () => ({ columns, rows }),
  );
  t.after(() => app.dispose());
  app.render();
  return app;
}
const labels = (a) => a.items().map((item) => a.text(item));
const action = (a, label) => {
  const item = a.items().find((item) => a.text(item) === label);
  assert.ok(item, `Missing action: ${label}`);
  item.run();
};

test("bulk update considers installed targets only and preserves each installation scope", (t) => {
  const a = fixture(t);
  a.installations = new Map([...a.installations].filter(([, p]) => p.name === "formatter"));
  const project = { ...a.plugins[1], scope: "project", enabled: false };
  a.installations.set(a.pluginId(project) + ":project", project);
  a.openOperation("update", undefined, true);
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(a.installations.size, 2);
  assert.equal(a.installations.get(a.pluginId(project) + ":project").enabled, false);
  assert.equal(a.messages[0].command, "/claude:plugin update");
  assert.ok(![...a.installations.values()].some((p) => p.blocked));
});

test("manual update requests partial consent without mislabeling the clean current install", (t) => {
  const a = fixture(t);
  const p = a.pluginView(a.plugins[11]);
  assert.equal(supportStatus(p), "partially upgradable");
  a.openOperation("update", p);
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(a.pluginView(p).partial, false);
  action(a, "Info");
  assert.match(a.detail.paragraphs.join("\n"), /current installation is supported/);
  assert.match(a.detail.paragraphs.join("\n"), /lspServers/);
  a.back();
  a.target.partial = true;
  a.execute();
  const updated = a.pluginView(p);
  assert.equal(updated.partial, true);
  assert.equal(updated.updateAvailable, false);
  assert.equal(updated.version, "2.0.0");
  assert.match(a.messages[0].command, /update .* --partial/);
  a.openOperation("update", updated);
  a.execute();
  assert.equal(a.messages[0].error, true, "manual update does not infer old consent");
});

test("remote install inspects compatibility before consent and never overrides unavailability", (t) => {
  const a = fixture(t);
  const partial = a.plugins[18];
  a.openOperation("install", partial);
  a.execute();
  assert.equal(partial.remote, false);
  assert.equal(partial.partial, true);
  assert.equal(a.messages[0].error, true);
  assert.ok(!a.pluginView(partial).installed);
  a.target.partial = true;
  a.execute();
  assert.equal(a.pluginView(partial).installed, true);
  assert.equal(a.pluginView(partial).remote, false);
  const blocked = a.plugins[19];
  a.openOperation("install", blocked);
  a.target.partial = true;
  a.execute();
  assert.equal(blocked.remote, false);
  assert.equal(blocked.blocked, true);
  assert.equal(a.messages[0].error, true);
  assert.ok(!a.pluginView(blocked).installed);
});

test("partial filter excludes installed records and combines with installed as a union", (t) => {
  const a = fixture(t);
  a.statusFilters = new Set(["partial"]);
  const partialRows = a.rootItems();
  assert.ok(partialRows.length > 1);
  assert.ok(partialRows.every((item) => a.text(item).includes("⊖")));
  assert.ok(partialRows.every((item) => !a.text(item).includes("tool-13")));
  a.statusFilters.add("installed");
  assert.ok(a.rootItems().some((item) => a.text(item).includes("tool-13")));
});

test("All browsing folds installations with User precedence independent of insertion order", (t) => {
  const a = fixture(t);
  const p = a.plugins[0];
  a.installations.set(a.pluginId(p) + ":project", { ...p, scope: "project", enabled: false });
  a.installations.set(a.pluginId(p) + ":user", { ...p, scope: "user", enabled: true });
  assert.equal(a.pluginView(p).scope, "user");
  assert.equal(a.pluginView(p, "project").enabled, false);
});

test("Local marketplace add remains removable from Local and its toggle does not change Base", (t) => {
  const a = fixture(t);
  a.openOperation("marketplace add", "org/other");
  a.target.local = true;
  a.execute();
  const market = a.markets.find((m) => m.name === "other");
  assert.deepEqual(a.layers(market), ["local"]);
  // Only Local declares the marketplace, so the switch has nothing to choose and runs there.
  a.openOperation("marketplace autoupdate", market);
  assert.equal(market.auto, true);
  assert.match(a.messages[0].command, /marketplace autoupdate other --scope user --local/);
  assert.deepEqual(a.layers(market), ["local"]);
  // The command itself refuses Base, which does not declare the marketplace.
  a.go("operation", { operation: "marketplace noautoupdate", subject: market, fixed: true });
  a.target = { scope: "user", local: false };
  a.execute();
  assert.equal(a.messages[0].error, true, "Base must not invent a declaration");
  assert.equal(market.auto, true);
  a.back();
  // The removal has nothing to choose either, so its question shows at once.
  a.openOperation("marketplace remove", market);
  assert.equal(a.page, "removal");
  assert.equal(a.target.local, true);
  assert.equal(a.removalPlan().error, undefined);
  a.execute();
  assert.ok(!a.markets.includes(market));
});

test("bulk Autoupdate changes both declaring layers while Local only preserves Base", (t) => {
  const a = fixture(t);
  const m = a.markets[0];
  m.layers = ["base", "local"];
  m.autoLayers = { base: false, local: true };
  m.auto = true;
  a.markets = [m];
  a.target = { scope: undefined, local: false };
  a.go("market-auto", { allScopes: true });
  // One marketplace, counted once, by the value that applies to it: Local keeps it on.
  assert.ok(!labels(a).includes("Enable autoupdate (1)"));
  assert.ok(labels(a).includes("Disable autoupdate (1)"));
  action(a, "Disable autoupdate (1)");
  assert.deepEqual(m.autoLayers, { base: false, local: false });
  assert.equal(a.messages[0].command, "/claude:plugin marketplace noautoupdate");
  a.target = { scope: undefined, local: true };
  a.go("market-auto", { allScopes: true });
  action(a, "Enable autoupdate (1)");
  assert.deepEqual(m.autoLayers, { base: false, local: true });
  assert.match(a.messages[0].command, /autoupdate --local$/);
});

test("Autoapply distinguishes unset and inherited values and respects project trust", (t) => {
  const a = fixture(t);
  a.autoapply = { "user:false": true, "project:false": false };
  assert.deepEqual(a.autoapplyState(), {
    value: false,
    scope: "project",
    local: false,
    source: "[project] Base",
  });
  a.projectTrusted = false;
  assert.deepEqual(a.autoapplyState(), {
    value: true,
    scope: "user",
    local: false,
    source: "[user] Base",
  });
  a.switchTab(5);
  a.render();
  a.handleInput("\r");
  const screen = () => a.render().map(stripTerminalSequences).join("\n");
  assert.match(screen(), /User +❯ On +Inherit/);
  assert.match(screen(), /Project +Off +Inherit/);
  assert.match(screen(), /Effective: On · \[user\] Base/);
  assert.match(screen(), /ignores Project settings/);
  a.handleInput("\x1b[C");
  a.handleInput(" ");
  assert.match(screen(), /Effective: On · \[user\] Local/);
  a.handleInput("\x1b[B");
  a.handleInput(" ");
  a.handleInput(" ");
  assert.match(screen(), /Project +Off +❯ Off/);
  assert.match(screen(), /Effective: On · \[user\] Local/);
  assert.match(a.messages[0].text, /ignores untrusted project settings/);
  assert.equal(a.autoapply["user:true"], true);
  assert.equal(a.autoapply["user:false"], true);
});

test("Pending shows the scoped plan and Apply reconciles only that declaration set", (t) => {
  const a = fixture(t);
  a.declarations.get("formatter@marketplace-01:user").enabled = false;
  a.switchTab(3);
  a.scopes.Pending = "project";
  assert.deepEqual(labels(a), [
    "Apply Project changes",
    "Install formatter@marketplace-01 [project]",
  ]);
  action(a, "Apply Project changes");
  assert.equal(a.pluginView(a.plugins[1], "project").installed, true);
  assert.deepEqual(a.pendingPlan(), [{ scope: "user", label: "Disable formatter@marketplace-01" }]);
  assert.ok(a.reloadScopes.has("project"));
});

test("Reset previews affected scopes, defaults to Cancel, and rebuilds retained declarations", (t) => {
  const a = fixture(t);
  a.incompatibleScopes.add("user");
  const user = a.pluginId(a.plugins[1]) + ":user";
  a.installations.delete(user);
  a.openOperation("reset");
  assert.equal(
    a.items().find((item) => a.text(item) === "All").description,
    "Only User needs recovery",
  );
  action(a, "All");
  assert.equal(a.page, "removal");
  assert.equal(a.confirmRemoval, false);
  assert.match(a.removalPlan().lines.join("\n"), /^Scope: User\n/);
  a.render();
  a.handleInput("\r");
  assert.ok(!a.installations.has(user));
  action(a, "All");
  a.render();
  a.handleInput("\x1b[C");
  a.handleInput("\r");
  assert.ok(a.installations.has(user));
  assert.equal(a.incompatibleScopes.size, 0);
  assert.equal(a.messages[0].command, "/claude:plugin reset");
  assert.equal(a.messages[0].scope, "user");
  a.tab = 4;
  a.scopes.Messages = "project";
  assert.deepEqual(a.rootItems(), []);
  assert.deepEqual([...a.reloadScopes], ["user"]);
});

test("Prune reports orphan dependencies without removing roots or disabled dependents' needs", (t) => {
  const a = fixture(t);
  const root = {
    ...a.plugins[20],
    installed: true,
    scope: "user",
    enabled: false,
    dependencies: [a.pluginId(a.plugins[21])],
  };
  const needed = { ...a.plugins[21], installed: true, scope: "user", autoInstalled: true };
  const orphan = { ...a.plugins[22], installed: true, scope: "user", autoInstalled: true };
  a.installations = new Map([root, needed, orphan].map((p) => [a.pluginId(p) + ":user", p]));
  a.openOperation("prune");
  a.target.dry = true;
  a.execute();
  assert.equal(a.installations.size, 3);
  assert.match(a.messages[0].text, /Would prune 1 unused dependency: tool-22/);
  a.openOperation("prune");
  a.execute();
  assert.equal(a.installations.size, 2);
  assert.ok(a.reloadScopes.has("user"));
  assert.ok(a.installations.has(a.pluginId(root) + ":user"));
  assert.ok(a.installations.has(a.pluginId(needed) + ":user"));
});

test("compact Help exposes complete reference prose through row-wise paging", (t) => {
  const a = fixture(t, 60, 20);
  a.go("help");
  const seen = new Set();
  for (let i = 0; i < 80; i++) {
    a.render()
      .map(stripTerminalSequences)
      .forEach((line) => seen.add(line.trim()));
    if (a.offset === a.maxOffset) break;
    a.handleInput("\x1b[6~");
  }
  assert.match([...seen].join(" "), /drag/);
  // A key and its meaning stay on one row.
  assert.ok([...seen].some((line) => line.includes("drag the thumb")));
  assert.ok(![...seen].some((line) => line.startsWith("thumb")));
  assert.match([...seen].join(" "), /unavailable/);
});

test("enablement opens on the layer that decides the state, and inverts the selected layer", (t) => {
  const a = fixture(t);
  const p = a.installations.get(a.pluginId(a.plugins[1]) + ":user");
  p.layers = ["base", "local"];
  p.enabledLayers = { base: false, local: true };
  p.enabled = true;
  // Local overrides Base, so the form of an enabled plugin opens on Local and reads Disable.
  a.openOperation("disable", p);
  assert.equal(a.target.local, true);
  assert.equal(a.operation(), "disable");
  // The verb follows the plugin, which is enabled, whichever configuration is chosen.
  a.target.local = false;
  assert.equal(a.operation(), "disable");
  // Local enables it, so a Base value could not take effect: refused, and nothing written.
  a.execute();
  assert.equal(a.messages[0].error, true);
  assert.equal(
    a.messages[0].text,
    `${p.name} stays enabled: Local enables it. Choose Local to disable it.`,
  );
  assert.deepEqual(p.enabledLayers, { base: false, local: true });
  a.target.local = true;
  a.execute();
  assert.deepEqual(p.enabledLayers, { base: false, local: false });
  assert.equal(p.enabled, false);
  // The form of a disabled plugin reads Enable in both configurations.
  a.openOperation("enable", p);
  assert.equal(a.operation(), "enable");
  a.target.local = false;
  assert.equal(a.operation(), "enable");
});

test("Space on Installed changes a plugin that only Local declares", (t) => {
  const a = fixture(t);
  const p = a.installations.get(a.pluginId(a.plugins[1]) + ":user");
  p.layers = ["local"];
  p.local = true;
  a.switchTab(1);
  a.render();
  const row = a.activeItems.find((item) => a.text(item).includes("formatter"));
  row.select();
  assert.equal(a.messages[0].text, "Disabled formatter.");
  assert.equal(p.enabled, false);
  assert.match(a.messages[0].command, /disable formatter@marketplace-01 --scope user --local/);
  a.render();
  a.activeItems.find((item) => a.text(item).includes("formatter")).select();
  assert.equal(a.messages[0].text, "Enabled formatter.");
  assert.equal(p.enabled, true);
});

test("Browse only advertises selection for rows with an available checkbox", (t) => {
  const a = fixture(t);
  for (const [name, selectable] of [
    ["formatter", false],
    ["language-tools", false],
    ["review-kit", true],
  ]) {
    a.query = name;
    const lines = a.render().map(stripTerminalSequences).join("\n");
    assert.equal(lines.includes("Space select"), selectable);
  }
});

test("disabled partial updates retain their recorded exemption when the candidate differs", (t) => {
  const a = fixture(t);
  const p = a.plugins[11];
  const record = a.installations.get(a.pluginId(p) + ":" + p.scope);
  record.enabled = false;
  record.partial = true;
  a.openOperation("update", p);
  a.execute();
  assert.equal(a.messages[0].error, false);
  assert.equal(a.pluginView(p).enabled, false);
});
test("removing Local restores the surviving Base enablement through Apply", (t) => {
  const a = fixture(t);
  const p = a.installations.get(a.pluginId(a.plugins[1]) + ":user");
  p.layers = ["base", "local"];
  p.enabledLayers = { base: false, local: true };
  p.enabled = true;
  a.openOperation("uninstall", p);
  a.target.local = true;
  a.execute();
  assert.deepEqual(p.layers, ["base"]);
  assert.deepEqual(p.enabledLayers, { base: false });
  // The command removes a declaration and changes nothing that runs. The difference waits.
  assert.equal(p.enabled, true);
  assert.ok(a.pendingPlan("user").some(({ label }) => label.startsWith("Disable ")));
  a.applyScope("user");
  assert.equal(a.pluginView(p).enabled, false);
});
test("cold metadata never invents a version", (t) => {
  const a = fixture(t);
  a.go("plugin", { plugin: a.plugins[18] });
  assert.match(a.render().map(stripTerminalSequences).join("\n"), /Version:\s+unknown/);
  action(a, "Info");
  assert.ok(a.detail.paragraphs.includes("Version: unknown"));
});

test("marketplace removal retains dependencies needed by a remaining root", (t) => {
  const a = fixture(t);
  const dependency = a.installations.get(a.pluginId(a.plugins[1]) + ":user");
  dependency.autoInstalled = true;
  const root = {
    ...a.plugins[20],
    scope: "user",
    installed: true,
    dependencies: [a.pluginId(dependency)],
  };
  a.installations.set(a.pluginId(root) + ":user", root);
  const market = a.markets[1];
  a.openOperation("marketplace remove", market);
  assert.ok(a.removalPlan().retained.includes(dependency));
  assert.ok(!a.removalPlan().removed.includes(dependency));
  a.execute();
  assert.ok(a.installations.has(a.pluginId(dependency) + ":user"));
  assert.ok(a.installations.has(a.pluginId(root) + ":user"));
  assert.ok(!a.markets.includes(market));
});
