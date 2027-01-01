/** @fileoverview Run shared Gherkin steps on the archived browser without launching production. */

import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual, stripVTControlCharacters } from "node:util";

import {
  numberedPlugins,
  numberedPluginsDescribed,
  numberedWords,
} from "../features/lib/path-marketplace.ts";
import {
  isControlRow,
  markedRows,
  messageActions,
  pickerBoxes,
  pickerControls,
  messageText,
  pickerKeys,
  pickerPaste,
  pickerRange,
  pickerText,
  pointerCell,
  removalChoice,
  scrollbar,
  scrollbarCell,
  searchField,
  sourceField,
  stripMessages,
  withoutFreeBox,
} from "../features/lib/plugin-picker.ts";

import { catalogSource, referenceDescription } from "./tui-browser-cases.mjs";
import { scenarios } from "./tui-gherkin.mjs";
import { officialName, seed, seedFailure, seedResult, withReference } from "./tui-reference.mjs";

function table(step) {
  const [header, ...rows] = step.argument.dataTable.rows;
  return rows.map(({ cells }) =>
    Object.fromEntries(cells.map(({ value }, i) => [header.cells[i].value, value])),
  );
}

/** Marks an offer that Pi finds unavailable or partly supported in its files. */
function readStatus(offers, name, text) {
  const [, partial, source] =
    /^the published plugin "([^"]+)" of the marketplace "([^"]+)" has an output style$/u.exec(
      text,
    ) ?? [];
  const [, missing] =
    /^the marketplace "[^"]+" no longer holds the files of the plugin "([^"]+)"$/u.exec(text) ?? [];
  if (partial) {
    offers.get(source).find((p) => p.name === partial).partial = true;
  }

  if (missing) {
    Object.assign(
      offers.get(name).find((p) => p.name === missing),
      { blocked: true, components: [], reasons: ["source missing"] },
    );
  }
}

/** A server that Pi writes, with the variables that it reads and does not get. */
function writtenServer(server, entry) {
  const names = [...JSON.stringify(entry).matchAll(/\$\{(\w+)\}/gu)].map(([, name]) => name);
  assert.ok(names.length);
  const withheld = names.filter((name) => name === "ANTHROPIC_API_KEY");
  const unset = names.filter((name) => !withheld.includes(name));
  const lead = "MCP server: " + server + " \u00b7 ";
  // Pi's built-in MCP never registers a server whose address reads an unset variable (BLT-04).
  const isRefused = unset.some((name) => entry.url?.includes("${" + name + "}"));
  return {
    mcpImplementation: "builtin",
    components: ["Skills", "MCP servers"].map((kind) => ({ kind, state: "supported" })),
    runtimeWarnings: [
      ...(unset.length ? ["variables not set: " + unset.join(", ")] : []),
      ...(withheld.length ? ["credentials it never gets: " + withheld.join(", ")] : []),
    ].map((fact) => lead + fact),
    installedState: isRefused ? [lead + "not loaded"] : [],
  };
}

function omitPart(plugin, component, reason) {
  plugin.partial = true;
  plugin.components ??= [{ kind: "Skills", state: "supported" }];
  plugin.components.push({ state: "unsupported", ...component });
  // Pi names its reasons in a fixed order: MCP before hooks.
  plugin.reasons = [...new Set([...(plugin.reasons ?? []), reason])].sort().reverse();
}

/** What a fetch finds in the plugins of the git repositories, by repository. */
function readRepositories(steps) {
  const found = new Map();
  for (const { text, argument } of steps) {
    const [, name, part] =
      /^the git repository "([^"]+)" adds this (\.mcp\.json|file "[^"]+") to the plugin "\1":$/u.exec(
        text,
      ) ?? [];
    if (!part) {
      continue;
    }

    const support = { components: [{ kind: "Skills", state: "supported" }] };
    const servers = Object.entries(JSON.parse(argument.docString.content).mcpServers);
    assert.equal(servers.length, 1);
    const [[server, { type }]] = servers;
    if (part === ".mcp.json") {
      assert.equal(type, "ws");
      omitPart(support, { kind: "MCP server: " + server, reason: type }, "unsupported mcp");
    } else {
      assert.equal(part + " " + type, 'file ".claude-plugin/plugin.json" bogus');
      Object.assign(support, { blocked: true, reasons: ["malformed mcp"] });
    }

    found.set(name, support);
  }

  return found;
}

/** Marks what a published plugin holds that Pi leaves out or does not set. */
function readLeftOut(offers, step) {
  const [, name, market, part] =
    /^the published plugin "([^"]+)" of the marketplace "([^"]+)" has (these hooks|the file "[^"]+")/u.exec(
      step.text,
    ) ?? [];
  if (!part) {
    return;
  }

  const plugin = offers.get(market).find((p) => p.name === name);
  if (/^the file "commands\/\w+\.md"$/u.test(part)) {
    plugin.components = ["Skills", "Commands"].map((kind) => ({ kind, state: "supported" }));
    return;
  }

  if (part === "these hooks") {
    for (const { event, matcher } of table(step)) {
      assert.equal(matcher, "");
      omitPart(plugin, { kind: "Hook: " + event }, "unsupported hooks");
    }

    return;
  }

  const file = JSON.parse(step.argument.docString.content);
  if (part === 'the file ".mcp.json"') {
    const servers = Object.entries(file.mcpServers);
    assert.ok(servers.length);
    for (const [server, entry] of servers) {
      if (entry.type === "ws") {
        omitPart(plugin, { kind: "MCP server: " + server, reason: entry.type }, "unsupported mcp");
      } else {
        assert.equal(servers.length, 1);
        Object.assign(plugin, writtenServer(server, entry));
      }
    }

    return;
  }

  assert.equal(part, 'the file ".claude-plugin/plugin.json"');
  plugin.optionsUnset = Object.entries(file.userConfig)
    .filter(([, option]) => option.required && option.default === undefined)
    .map(([key]) => key);
  assert.ok(Object.keys(file.userConfig).length);
}

/** A plugin of a git repository, which no clone holds yet. Its repository has its name. */
function gitOffer({ name, repository, pinned }) {
  assert.equal(repository, name);
  return {
    name,
    sourceType: "git",
    remote: true,
    ...(pinned === "true" && { pinned: true }),
    fetchedSupport: { version: "1.0.0", components: [{ kind: "Skills", state: "supported" }] },
  };
}

function readOffer(offers, name, step) {
  const { text } = step;
  if (/ is published as (?:a dir source|the official marketplace)$/u.test(text)) {
    offers.set(name, []);
  }

  const separate =
    /^the separate source "([^"]+)" offers app version "([^"]+)" with a command$/u.exec(text);
  if (separate && offers.has(separate[1])) {
    const components = ["Skills", "Commands"].map((kind) => ({ kind, state: "supported" }));
    const app = { name: "app", version: separate[2], description: "Project app.", components };
    offers.set(separate[1], [app]);
  }

  if (/ offers these plugins(?: with descriptions)?:$/u.test(text)) {
    offers.set(name, table(step));
  }

  const numbered = / offers (\d+) numbered plugins$/u.exec(text);
  if (numbered) {
    offers.set(name, numberedPlugins(Number(numbered[1])));
  }

  const mixed = / offers (\d+) numbered plugins, and (\d+) to (\d+) have a description$/u.exec(
    text,
  );
  if (mixed) {
    offers.set(name, numberedPluginsDescribed(...mixed.slice(1).map(Number)));
  }

  const worded = / offers "([^"]+)" with a description of (\d+) numbered words$/u.exec(text);
  if (worded) {
    const description = numberedWords(Number(worded[2]));
    offers.set(name, [{ name: worded[1], version: "1.0.0", description }]);
  }

  if (text.endsWith("offers these plugins from git repositories:")) {
    offers.get(name).push(...table(step).map(gitOffer));
  }

  if (text.endsWith("offers these plugins with dependencies:")) {
    offers.set(
      name,
      table(step).map(({ dependencies, ...plugin }) => ({
        ...plugin,
        dependencies: dependencies
          ? dependencies.split(", ").map((id) => (id.includes("@") ? id : id + "@" + name))
          : [],
      })),
    );
  }

  if (text.endsWith("publishes this manifest:")) {
    const { plugins } = JSON.parse(step.argument.docString.content);
    const earlier = offers.get(name);
    offers.set(
      name,
      plugins.map(({ name, version, description, displayName, defaultEnabled, ...entry }) => ({
        name,
        version,
        ...(typeof entry.source === "object" && { remote: true }),
        ...(entry.dependencies && { dependencies: entry.dependencies }),
        ...(earlier.some((p) => p.name === name && p.partial) && { partial: true }),
        description: referenceDescription(description ?? ""),
        ...(displayName !== undefined && { displayName }),
        ...(defaultEnabled === false && { defaultEnabled }),
      })),
    );
  }

  const agent =
    /^the published plugin "app" of the marketplace "tools" has (these agents:|the agent "helper"|two agents named "helper")/.exec(
      text,
    );
  if (agent) {
    const app = offers.get("tools").find((p) => p.name === "app");
    app.components = ["Skills", "Agents"].map((kind) => ({ kind, state: "supported" }));
    app.runtimeRequirements = ["pi-subagents"];
    app.agents = agent[1].startsWith("two ") ? ["first", "second"] : ["helper"];
  }

  readStatus(offers, name, text);
  readLeftOut(offers, step);
  const mcp =
    /the published plugin "([^"]+)" of the marketplace "([^"]+)" has the stub mcp server/.exec(
      text,
    );
  if (mcp) {
    const plugin = offers.get(mcp[2]).find((p) => p.name === mcp[1]);
    plugin.components = ["Skills", "MCP servers"].map((kind) => ({ kind, state: "supported" }));
  }
}

function storedSource(raw) {
  const segments = catalogSource(true).raw.split("example.test/")[1].split("end?")[0];
  const sources = [
    catalogSource(false),
    catalogSource(true),
    {
      raw: "https://example.test/teams/marketplaces/development-tools/marketplace.json",
      display: "https://example.test/teams/marketplaces/development-tools/marketplace.json",
    },
    {
      raw: "https://example.test/org's/catalog.json?token=demo",
      display: "https://example.test/org's/catalog.json?token=***",
    },
    {
      raw: "https://example.test/m?token=demo?private",
      display: "https://example.test/m?token=***",
    },
    {
      raw:
        "https://alice:demo@example.test/" +
        segments +
        "org's/catalog.json?token=demo&token=HIDDEN71#ref=PRIVATE8",
      display:
        "https://***@example.test/" + segments + "org's/catalog.json?token=***&token=***#ref=***",
    },
    {
      raw:
        "https://alice:demo@example.test/" +
        segments +
        "m?token=demo?private&token=HIDDEN71#ref=PRIVATE8",
      display: "https://***@example.test/" + segments + "m?token=***&token=***#ref=***",
    },
  ];
  const source = sources.find((entry) => entry.raw === raw);
  assert.ok(source, "unknown catalog source");
  return source;
}

function readLocalMarket(fixture, text) {
  const local =
    /marketplace add \{home\}\/marketplaces\/(\S+) --scope (user|project) --local"/.exec(text);
  if (local) {
    const [, market, scope] = local;
    const base = fixture.markets.find((m) => m.name === market && m.scope === scope);
    if (base) {
      base.layers = ["base", "local"];
    } else {
      fixture.markets.push({ name: market, scope, local: true });
    }
  }
}

function readAutoupdate(fixture, text) {
  const switched =
    /^the user has run "\/claude:plugin marketplace (no)?autoupdate (\S+) --scope (user|project)( --local)?"$/u.exec(
      text,
    );
  if (switched) {
    const market = fixture.markets.find((m) => m.name === switched[2] && m.scope === switched[3]);
    market.autoLayers = { ...market.autoLayers, [switched[4] ? "local" : "base"]: !switched[1] };
  }
}

function readMarketplace(fixture, offers, name, step) {
  const { text } = step;
  const add = /is added to the (user|project) scope/.exec(text);
  if (add) {
    fixture.markets.push({ name, scope: add[1] });
  }

  const stored = /has the stored (url|hosted) source "(.+)" in the project scope/.exec(text);
  if (stored) {
    const market = fixture.markets.find((m) => m.name === name && m.scope === "project");
    market.stored = storedSource(stored[2]);
    if (stored[1] === "hosted") {
      // These fixtures publish relative paths, which a hosted catalog cannot serve.
      for (const offer of offers.get(name)) {
        offer.blocked = true;
      }
    }
  }

  const added =
    /marketplace add \{home\}\/marketplaces\/(\S+) --scope (user|project)" in pi's terminal/.exec(
      text,
    );
  if (added) {
    fixture.markets.push({ name: added[1], scope: added[2] });
  }

  if (text.includes("and a separate info source")) {
    fixture.markets.push({ name, scope: "user" }, { name, scope: "project" });
    for (const plugin of offers.get(name)) {
      plugin.scope = "user";
    }
  }

  readLocalMarket(fixture, text);
  readAutoupdate(fixture, text);
  const layer = /a config in scope (user|project) and layer local, with these marketplaces:/.exec(
    text,
  );
  if (layer) {
    for (const row of table(step)) {
      const market = fixture.markets.find((m) => m.name === row.name && m.scope === layer[1]);
      assert.ok(market);
      market.layers = ["base", "local"];
    }
  }
}

function readEnabledLayers(fixture, step, title) {
  const config =
    /^a config in scope (project|user) and layer (base|local), with these plugins:$/u.exec(
      step.text,
    );
  if (!config || (!pendingScenario.test(title) && fixture.installations.length === 0)) {
    return;
  }

  const [, scope, layer] = config;
  if (pendingScenario.test(title)) {
    fixture.edits ??= [];
    fixture.edits.push({ scope, layer, plugins: table(step) });
    return;
  }

  if (scope !== "project") {
    return;
  }

  const [record] = fixture.installations;
  assert.equal(fixture.installations.length, 1);
  assert.deepEqual(record.layers, ["base", "local"]);
  const [app, sibling] = table(step);
  const base = layer === "base";
  assert.deepEqual(sibling, {
    marketplace: "tools",
    plugin: base ? "later" : "other",
    enabled: base ? "false" : "true",
  });
  assert.equal(app.plugin + "@" + app.marketplace, record.name + "@" + record.market);
  assert.match(app.enabled, base ? /^true$/ : /^(true|false)?$/);
  record.enabledLayers ??= {};
  if (app.enabled !== "") {
    record.enabledLayers[layer] = app.enabled === "true";
  }
}

/**
 * A marketplace that offers a plugin at another version after its install has an update for
 * it. `offered` holds the offers at the time of each install.
 */
function readUpdates({ plugins, installations }, offered) {
  const parts = ({ components, partial = false, reasons = [] }) => ({
    components: components ?? [{ kind: "Skills", state: "supported" }],
    partial,
    reasons,
  });
  for (const record of installations) {
    const isSame = (p) => p.name === record.name;
    const taken = offered.get(record)?.get(record.market).find(isSame);
    const offer = plugins.find((p) => isSame(p) && p.market === record.market);
    if (taken && taken.version !== offer.version) {
      const { components, partial } = parts(offer);
      Object.assign(record, {
        version: taken.version,
        ...parts(taken),
        updateAvailable: true,
        candidateVersion: offer.version,
        // The offer names what it leaves out before what it installs.
        candidateComponents: components.toSorted(
          (a, b) => Number(b.state === "unsupported") - Number(a.state === "unsupported"),
        ),
        candidatePartial: partial,
      });
    }
  }
}

function installDependencies({ plugins, installations }, record, offer, offered) {
  for (const dependency of offer.dependencies ?? []) {
    const id = dependency.includes("@") ? dependency : dependency + "@" + offer.market;
    const lib = plugins.find((p) => p.name + "@" + p.market === id);
    assert.ok(lib, dependency);
    const isHere = installations.some(
      (p) => p.name === lib.name && p.scope === record.scope && p.market === lib.market,
    );
    if (!isHere) {
      const added = { ...record, name: lib.name, enabled: true, autoInstalled: true };
      delete added.isRemoved;
      installations.push(added);
      offered.set(added, offered.get(record));
    }
  }
}

const pendingScenario =
  /^Pending (?:ignores Browse|is empty|rows never|scrolls a complete|reload activates)|^Apply (?:runs only the displayed|stops for|stops when a disable|preserves a completed|Retry)|^Closing during Apply/u;

function readAutoapply(fixture, step, title) {
  const config = /^a config in scope (user|project) and layer (base|local), with this text:$/.exec(
    step.text,
  );
  if (step.text === 'pi runs with the scripted model in a project the user marked "do not trust"') {
    fixture.projectTrusted = false;
  }

  if (config && title?.startsWith("Autoapply ")) {
    const { autoapply } = JSON.parse(step.argument.docString.content);
    assert.equal(typeof autoapply, "boolean");
    fixture.autoapply ??= {};
    fixture.autoapply[config[1] + ":" + (config[2] === "local")] = autoapply;
  }
}

function fixtureFor(steps, title) {
  const fixture = {
    markets: [],
    plugins: [],
    installations: [],
    declarations: [],
    marketRoot: "{home}/marketplaces",
  };
  fixture.duplicate = steps.some(({ text }) => text.startsWith("a second marketplace declaring"));
  const offers = new Map();
  const offered = new Map();
  for (const step of steps) {
    const { text } = step;
    const [, name] = text.match(/^the marketplace "([^"]+)"/) ?? [];
    readOffer(offers, name, step);
    readMarketplace(fixture, offers, name, step);
    readEnabledLayers(fixture, step, title);
    readAutoapply(fixture, step, title);

    const command =
      /^the user has run "\/claude:plugin (install|uninstall|disable) (\S+)@(\S+) --scope (user|project)(.*?)"(?:, which did not fail)?$/.exec(
        text,
      );
    if (command) {
      const record = install(fixture, command);
      if (record) {
        offered.set(record, structuredClone(offers));
      }
    }
  }

  fixture.markets.sort((a, b) => a.scope.localeCompare(b.scope));
  for (const [name, support] of readRepositories(steps)) {
    const plugin = [...offers.values()].flat().find((p) => p.remote && p.name === name);
    Object.assign(plugin.fetchedSupport, support);
  }

  populatePlugins(fixture, offers, entryPerRecord.has(title));
  if (title === "A name of the other scope keeps its checks and its filter") {
    fixture.sharedCatalog = "tools";
  }

  if (title === "The last record of a name takes its checks and its filter along") {
    fixture.readded = "tools";
  }

  // A dependency joins the list while the loop runs, so what it needs comes in too.
  for (const record of fixture.installations) {
    const offer = fixture.plugins.find((p) => p.name === record.name && p.market === record.market);
    if (offer.runtimeWarnings) {
      record.runtimeWarnings = [...offer.installedState, ...offer.runtimeWarnings];
    }

    installDependencies(fixture, record, offer, offered);
  }

  fixture.installations = fixture.installations.filter((p) => !p.isRemoved);
  readUpdates(fixture, offered);
  fixture.published = [...offers]
    .filter(([name]) => name !== officialName && !fixture.markets.some((m) => m.name === name))
    .map(([name, plugins]) => ({ name, plugins }));

  return fixture;
}

// The pin counts the entries of a name on its marketplace page. So only a
// scenario that opens no such page can have one entry for each scope record.
const entryPerRecord = new Set([
  "A marketplace in both scopes has one checkbox",
  "Fetching for one of two scopes names the scope",
]);

function populatePlugins(fixture, offers, perRecord) {
  for (const name of new Set(fixture.markets.map((market) => market.name))) {
    for (const plugin of offers.get(name)) {
      const markets = fixture.markets.filter((m) => m.name === name);
      if (markets.length > 1 && (perRecord || markets.some((m) => m.local))) {
        for (const { scope } of markets) {
          const isHere = fixture.installations.some(
            (p) => p.name === plugin.name && p.market === name && p.scope === scope,
          );
          const fetched = isHere && plugin.remote && { remote: false, ...plugin.fetchedSupport };
          fixture.plugins.push({ ...plugin, ...fetched, market: name, scope });
        }
      } else {
        fixture.plugins.push({ ...plugin, market: name });
      }
    }
  }
}

const pageLines = (app) => app.render().slice(3, -2).map(stripVTControlCharacters);

function sharedRows(app) {
  const lines = pageLines(app);
  const rows = lines
    .filter((line) => !isControlRow(line))
    .map((line) => withoutFreeBox(line).trim())
    .filter(Boolean);

  // D-PBT-07. Only the pin lists the newly installed app last.
  if (rows[0] === "‹ tools [project]") {
    const libraries = Array.from({ length: 11 }, (_, i) => "lib-" + String(i + 1).padStart(2, "0"));
    for (const previous of ["lib", libraries.join(", ")]) {
      const index = rows.indexOf("Installed:   " + previous + ", app");
      if (index >= 0) {
        rows[index] = "Installed:   app, " + previous;
      }
    }
  }

  // Pi names the companion that runs the servers, on Info alone.
  const implementation = rows.indexOf("MCP implementation: builtin");
  if (implementation >= 0) {
    rows.splice(implementation, 1, ...(rows[0] === "‹ Info" ? ["Requires mcp"] : []));
  }

  // The pinned browser always reserves a checkbox row, including supported offers.
  const box = rows.indexOf("[ ] Partial (omit unsupported components)");
  if (box >= 0 && /^‹ (Install|Update) · /u.test(rows[0])) {
    rows.splice(box, 1);
  }

  // The typed `fetch` and `info --fetch` do the same. Pi runs and names the first one.
  return rows.map((line) =>
    line
      .replace(/^\/claude:plugin info --fetch /u, "/claude:plugin fetch ")
      .replace(
        "Install shows what Partial will omit.",
        "Install shows which components Pi will omit.",
      )
      .replace(
        "Partial cannot override this unavailable result.",
        "Force install cannot make this plugin available.",
      )
      .replace("Needs Partial:", "Needs Force:")
      .replace(": needs Partial ", ": needs Force "),
  );
}

const delayedInstalls = new Set([
  "A delayed marketplace refresh shows the installation result",
  "Down during a marketplace refresh preserves the short result",
  "Down during a marketplace refresh preserves the last warning",
]);

function checkDelayedFixture(fixture, overflow) {
  const libraries = Array.from(
    { length: overflow ? 11 : 0 },
    (_, i) => "lib-" + String(i + 1).padStart(2, "0"),
  );
  assert.deepEqual(fixture.markets, [
    { name: "tools", scope: "project", ...(overflow && { layers: ["base"] }) },
    { name: "spare", scope: "user" },
  ]);
  assert.deepEqual(
    fixture.installations,
    libraries.map((name) => ({
      name,
      scope: "project",
      market: "tools",
      layers: ["base"],
      local: false,
      enabled: true,
    })),
  );
  assert.deepEqual(fixture.plugins, [
    {
      name: "app",
      version: "1.0.0",
      market: "tools",
      components: ["Skills", "Agents"].map((kind) => ({ kind, state: "supported" })),
      runtimeRequirements: ["pi-subagents"],
      agents: overflow ? ["first", "second"] : ["helper"],
      ...(overflow && { dependencies: libraries.map((name) => name + "@tools") }),
    },
    ...libraries.map((name) => ({ name, version: "1.0.0", market: "tools", dependencies: [] })),
  ]);
}

async function replayDelayed(Browser, fixture, size, steps, setup, name) {
  const overflow = name.endsWith("last warning");
  checkDelayedFixture(fixture, overflow);
  const action = name.startsWith("Down") ? 'presses "Down" during' : "waits for";
  const submit = steps.findIndex(
    (s) =>
      s.text === "the user confirms the installation and " + action + " the marketplace refresh",
  );
  assert.ok(submit > 0);
  // Only Pi can hold the read, receive Down and page the real diagnostics.
  // On the pin Enter synchronously returns to the installed detail.
  const detail = submit + 1;
  const closed = steps.findIndex(
    (s) => s.text === "the plugin picker is closed without a duplicate notice",
  );
  assert.ok(closed > detail);
  const route = [
    ...steps.slice(0, submit),
    { text: 'the user presses "Enter" in the plugin browser' },
    ...steps.slice(detail, closed + 1),
  ];
  assert.equal(await replayEntry(Browser, fixture, size, route, setup), overflow ? 15 : 12);
}

function initialSize(setup) {
  const size = { columns: 120, rows: 40 };
  for (const { text } of setup) {
    resizeTerminal(size, text);
  }

  return size;
}

function checkPinChoice(app, rows, label, plain, first) {
  assert.equal(app.page, "removal");
  assert.equal(app.confirmRemoval, label === "Uninstall");
  const buttons = rows.filter((row) =>
    /^ +Cancel +Uninstall *$/u.test(stripVTControlCharacters(row)),
  );
  const selected = (word) =>
    plain || word !== label ? " " + word + " " : "\x1b[7m " + word + " \x1b[0m";
  assert.deepEqual(buttons, ["   " + selected("Cancel") + "  " + selected("Uninstall")]);
  // The original loses the cue. Moving must leave even the raw frame identical.
  if (plain && first) {
    assert.deepEqual(rows, first);
  }
}

function checkChoiceStep(app, text, argument, expected, closed) {
  if (argument?.docString) {
    const rows = sharedRows(app);
    if (text === "the removal question shows these rows above the choices:") {
      assert.equal(rows.pop(), "Cancel    Uninstall");
    }

    assert.deepEqual(rows, pickerText(argument.docString.content).split("\n"));
  } else if (text.startsWith("the installation record of ")) {
    checkCancellation(app, text, argument, expected);
  } else if (text.startsWith('the "claude-plugins.local.json" file of the ')) {
    assert.ok([...app.installations.values()].every((p) => !p.local));
  } else if (text === "the user starts tracing the confirmation") {
    assert.deepEqual([app.installations, app.declarations], expected);
  } else {
    assert.equal(text, "the plugin picker is closed without a duplicate notice");
    assert.ok(closed);
  }
}

async function replayChoice(Browser, fixture, size, steps, palette, confirm) {
  const plain = palette !== undefined;
  const frames = [];
  let closed = false;
  const app = new Browser(
    undefined,
    () => {
      closed = true;
    },
    () => size,
    "empty",
    palette,
  );
  const record = (input) =>
    frames.push({
      input,
      rows: app.render(),
      installed: [...app.installations.keys()],
      page: app.page,
    });
  const labels = [];
  let first;
  try {
    seed(app, fixture);
    record("Open");
    const expected = structuredClone([app.installations, app.declarations]);
    for (const { text, argument } of steps) {
      const press = /^the user presses "(.+)" in the plugin browser$/.exec(text);
      const mark = /^the removal question marks "(Cancel|Uninstall)"$/.exec(text);
      if (press) {
        pressKeys(app, press[1], () => closed, record);
      } else if (mark) {
        const rows = app.render();
        checkPinChoice(app, rows, mark[1], plain, first);
        first ??= rows;
        labels.push(mark[1]);
      } else {
        checkChoiceStep(app, text, argument, expected, closed);
      }
    }

    assert.deepEqual(labels, confirm ? ["Cancel", "Uninstall"] : ["Cancel", "Uninstall", "Cancel"]);
    assert.ok(closed);
    if (confirm) {
      for (const map of expected) {
        assert.ok(map.delete("app@tools:project"));
      }
    }

    assert.deepEqual([app.installations, app.declarations], expected);
  } finally {
    app.dispose();
    const folder = await mkdtemp(path.join(tmpdir(), "pi-removal-"));
    const file = path.join(folder, plain ? "plain.json" : "styled.json");
    await writeFile(file, JSON.stringify({ fixture, size, frames, labels, closed }) + "\n", {
      mode: 0o600,
    });
    process.stdout.write("Removal " + (confirm ? "Uninstall" : "Cancel") + ": " + file + "\n");
  }
}

// D-PBT-10. The pin predates the warning prefix and reinstall preview.
const priorRows = {
  "Help opens a reference from the current page": [
    ["Open the plugin browser with /claude:plugin or /claude:plugin browse.\n", ""],
  ],
  "Update plugins of a marketplace opens on Configurations": [
    [
      "⚠ Content left out: lib. Updated 2 plugins of tools.",
      "Updated 2 plugins of tools. Content left out: lib.",
    ],
  ],
  "Reinstall plugins leaves disabled plugins alone and names them": [
    [
      "⚠ Content left out: lib. Reinstalled 2 plugins. Disabled, not reinstalled: off.",
      "Reinstalled 2 plugins. Disabled, not reinstalled: off. Content left out: lib.",
    ],
  ],
  "A batch of partially supported plugins offers only Force install": [
    ["⚠ Content left out. Installed 2 plugins.", "Installed 2 plugins."],
  ],
  "The message of several plugins lists each one": [
    [
      "⚠ Content left out: lint, web, app and 1 more. Updated 5 plugins.",
      "Updated 5 plugins. Content left out: lint, web, app and 1 more.",
    ],
  ],
  "The form of a reinstall opens on Keep data and says what happens without it": [
    ["Update available: 1.0.0 → 2.0.0\n", ""],
    ["⊖ Hook: ConfigChange · unsupported\n", ""],
  ],
  "Reinstall names both versions and what it left out": [
    [
      "Omitted: unsupported hooks. Data kept.",
      "Unsupported content left out; see Info. Data kept.",
    ],
  ],
};
// The pin uses a checkbox for omissions and runs bulk actions from the scope list.
// Replay the same choices with the keys that its forms accept.
const pinnedKeys = {
  "Update plugins of a marketplace opens on Configurations": {
    "End Enter": "Down Space End Enter",
  },
  "Update plugins can take only the plugins of Local": {
    "Right Ctrl+A Enter Up Space": "Right Ctrl+A Enter Down Down Down Space",
    "Down Enter": "Home Enter",
  },
  "Update plugins with nothing to do changes nothing": {
    "Enter Home Right End Up Enter": "Enter Down Enter",
    "Enter Up Space Down Enter": "Enter Down Down Down Space Home Enter",
  },
  "Reinstall plugins opens on Keep data and keeps what the user wants to keep": {
    "Down Enter": "Home Enter",
  },
  "Reinstall plugins of a marketplace touches no other marketplace": {
    "Down Enter": "End Enter",
  },
  "A batch installs what it can and names the rest": {
    "Space Down Space Down Space i End Up Enter": "Space Down Space Down Space i End Enter",
  },
  "A batch of partially supported plugins offers only Force install": {
    Enter: "Up Up Space End Enter",
  },
  "Force install names what it omits and installs the rest": {
    "End Enter": "Down Space End Enter",
  },
  "Long compatibility text leaves the choices in place": {
    Down: "End",
    Up: "Home",
  },
  "A download that finds omissions asks for Force install": {
    Enter: "Up Space End Enter",
  },
  "A change of the scope keeps the options and the marker": {
    "End Enter": "End Up Space End Enter",
  },
  "Info shows what an update brings": {
    "Escape Home Down Enter Enter": "Escape Home Down Enter Down Enter",
  },
  "Force update names what it leaves out": {
    "End Enter": "Space End Enter",
  },
  "Reinstall plugins leaves disabled plugins alone and names them": {
    "Right Ctrl+A Down Enter Home Right End Enter": "Right Ctrl+A Down Enter Home Down Enter",
    "Enter Home Right Right End Up Enter": "Enter Home Down Down Enter",
  },
  "The message of several plugins lists each one": {
    "Down Down Enter Down Enter": "Down Down Enter End Enter",
    "Escape Left Ctrl+A Enter End Enter": "Escape Left Ctrl+A Enter End Space Home Enter",
  },
};

function pinnedSteps({ name, steps }) {
  const copy = structuredClone(steps);
  const keys = pinnedKeys[name];
  for (const step of copy) {
    if (name === "Long Info scrolls by wheel, scrollbar and keys") {
      // The archived install form spends one row on its Partial checkbox.
      step.text = step.text
        .replace("Info 1\\u20136 of 20", "Info 1\\u20135 of 20")
        .replace("Info 2\\u20137 of 20", "Info 2\\u20136 of 20")
        .replace("Info 8\\u201313 of 20", "Info 7\\u201311 of 20");
    }

    const press = /^the user presses "(.+)" in the plugin browser$/u.exec(step.text);
    if (press && keys?.[press[1]]) {
      step.text = step.text.replace(press[1], keys[press[1]]);
    }

    const doc = step.argument?.docString;
    if (doc && step.text === "the plugin browser shows these rows:") {
      doc.content = pinnedForm(doc.content);
    }
  }

  return copy;
}

function pinnedForm(text) {
  if (
    /^‹ (Update|Reinstall) plugins/u.test(text) &&
    text.includes("skips partially supported plugins.")
  ) {
    const update = text.startsWith("‹ Update");
    const market = text.includes("plugins · ");
    const scopes = (text.includes("❯ Update") ? "Scope\n❯ All" : "Scope\nAll") + "\nProject\nUser";
    const fields = text
      .split(/\n(?:Update|Reinstall) skips/u)[0]
      .replace("Scope: (x) All  ( ) Project  ( ) User", scopes);
    const action = update ? "Update" : "Reinstall";
    return (
      fields +
      (update ? "\n[ ] Partial (omit unsupported components)" : "") +
      (market ? "\n" + action : "") +
      (text.includes("Changes applied.") ? "\nChanges applied. Reload now ^R" : "")
    );
  }

  return text
    .replace(
      /❯ Info\n⚠ Pi will omit unsupported components\.\nThe offered version leaves parts out:[^]+?Force update/u,
      "❯ [ ] Partial (omit unsupported components)\nInfo\nUpdate",
    )
    .replace(
      /⚠ (?:Pi will omit unsupported components\.|Force omits parts of .*)\n(❯ )?Force install/u,
      "$1Install",
    )
    .replace("⚠ Pi will omit unsupported components.\n", "")
    .replace("Force reinstall", "Reinstall")
    .replace("needs Force install.", "needs Partial.")
    .replace("installation can proceed.\n⚠ Plugins", "⚠ Plugins")
    .replace("Info 1\\u20136 of 7", "Info 1\\u20135 of 7");
}

function referenceSteps(example) {
  const { name } = example;
  const steps = pinnedSteps(example);
  if (pendingScenario.test(name)) {
    // The prototype names the plugin but has no source for a disable.
    for (const { argument } of steps) {
      if (argument?.docString) {
        argument.docString.content = argument.docString.content.replace(
          /(Disable app@tools) \((Local|Base)\)/gu,
          "$1",
        );
      }
    }

    return steps;
  }

  const differences = priorRows[name];
  if (!differences) {
    return steps;
  }

  for (const [now, prior] of differences) {
    let replaced = false;
    for (const { argument } of steps) {
      if (argument?.docString?.content.includes(now)) {
        argument.docString.content = argument.docString.content.replaceAll(now, prior);
        replaced = true;
      }
    }

    assert.ok(replaced, name + ": " + now);
  }

  return steps;
}

async function replayReset(Browser, scenario, first, fixture, size, setup, palette) {
  const route = sharedSteps(scenario, first)
    .slice(first + 1)
    .filter(({ text }) => !text.endsWith(" scope are remembered"));
  if (firstOnlyInPi.has(scenario.name)) {
    await replayEntry(Browser, fixture, size, route, setup, palette);
    return;
  }

  const hardLinks = scenario.name === "Reset All removes reviewed hard links across scopes";
  const end = route.findIndex(
    ({ text }) => text.startsWith("the browser reports ") || text.startsWith("the files of "),
  );
  assert.ok(end > 0);
  const common = structuredClone(
    route.slice(0, end).filter((step) => step.text !== "the user starts tracing the confirmation"),
  );
  // The pin has declarations but no file inventory or saved plugin options.
  if (hardLinks) {
    assert.equal(
      route[end].text,
      'the browser reports "Project: 1 data entry." and "User: 1 data entry." without reload',
    );
    common.push(route[end + 1], route[end + 2]);
  } else {
    const review = common.find(({ argument }) =>
      argument?.docString?.content.includes("Cancel    Reset"),
    );
    const rows = review.argument.docString.content.split("\n");
    const firstExtra = rows.indexOf("Keep saved options and shared data (_shared).");
    assert.ok(firstExtra > 0);
    review.argument.docString.content = [...rows.slice(0, firstExtra), "Cancel    Reset"].join(
      "\n",
    );
  }

  const commands = [];
  class ResetBrowser extends Browser {
    execute() {
      commands.push(this.commandFor(this.operation(), this.detail.subject, this.target));
    }
  }
  await replayEntry(ResetBrowser, fixture, size, common, setup, palette);
  const command = hardLinks
    ? "/claude:plugin reset"
    : route
        .flatMap((step) => step.argument?.docString?.content.split("\n") ?? [])
        .find((line) => line.startsWith("/claude:plugin reset"));
  assert.deepEqual(commands, command ? [command] : []);
}

async function replayImport(Browser, scenario, first, fixture, size, setup, palette) {
  const route = sharedSteps(scenario, first).slice(first + 1);
  const result = route.findIndex(({ text }) => text.startsWith("the browser reports "));
  const commands = [];
  // Check the execution key and target, stopping before the pin simulates the outcome.
  class ImportBrowser extends Browser {
    execute() {
      commands.push(this.commandFor(this.operation(), this.detail.subject, this.target));
      this.back();
    }
  }

  const installed = fixture.installations.map(({ name, market, scope, enabled }) => [
    name,
    market,
    scope,
    enabled,
  ]);
  const repair = "Import retries only the scope whose declarations were not saved";
  const enable = "Import retries a failed enable declaration";
  // Manual repairs happen after the same failed Project import.
  const initial = [
    "Import retires Retry after a manual repair before opening Messages",
    "Import retires Retry after a manual repair while Retry is visible",
  ].includes(scenario.name)
    ? enable
    : scenario.name;
  const seeds = new Map([
    [enable, [["app", "tools", "project", false]]],
    [repair, [["app", "tools", "project", true]]],
    ["Import counts skipped and failed items separately", [["app", "tools", "project", false]]],
    ["Import activates the installed skill and server", [["lib", "tools", "user", true]]],
  ]);
  assert.deepEqual(installed, seeds.get(initial) ?? []);
  const common = result < 0 ? route : route.slice(0, result);
  const setupStep = new Map([
    [repair, "a config in scope project and layer base, with this text:"],
    [enable, "the project scope folder becomes read-only for import"],
  ]).get(initial);
  if (setupStep) {
    // The pin has no Base file. Check dispatch and the return to Import.
    assert.equal(common.shift().text, setupStep);
    common.push({ text: 'the plugin browser marks the row "Import"' });
  }

  await replayEntry(ImportBrowser, fixture, size, common, setup, palette);
  const command =
    initial === enable
      ? "/claude:plugin import --scope project"
      : route
          .flatMap((step) => step.argument?.docString?.content.split("\n") ?? [])
          .find((line) => line.startsWith("/claude:plugin import"));
  const all =
    initial === repair ||
    common.some(({ text }) => text === 'the plugin browser marks the row "All"');
  assert.deepEqual(commands, result < 0 ? [] : [all ? "/claude:plugin import" : command]);
}

/** The pin has no scope files. Configure and the two Help commands follow its last command. */
function sharedHelpSteps({ steps, example: [, command] }, first) {
  const route = steps
    .slice(first + 1)
    .filter(
      ({ text }) =>
        !/^the files of the .* scope are/.test(text) &&
        text !== 'the user presses "Down" 0 times in the plugin browser',
    );
  return ["configure", "help", "marketplace help"].includes(command) ? route.slice(0, 2) : route;
}

async function replay(Browser, example, ansiPalette) {
  const steps = referenceSteps(example);
  const scenario = { ...example, steps };
  const first = steps.findIndex((step) => step.text.startsWith("the user opens the plugin picker"));
  assert.ok(first >= 0);
  const setup = steps.slice(0, first);
  const size = initialSize(setup);
  const fixture = {
    ...fixtureFor(setup, scenario.name),
    failure: scenario.name.startsWith("Autoupdate Retry ") ? undefined : readFailure(setup, steps),
  };
  for (const step of steps.slice(first + 1)) {
    const later = /^the marketplace "([^"]+)" offers these plugins:$/u.exec(step.text);
    if (later) {
      for (const market of fixture.markets.filter((m) => m.name === later[1])) {
        market.next = table(step);
      }
    }
  }

  const palette = setup.some(({ text }) => text === "the terminal has inverse styling disabled")
    ? { ...ansiPalette(), inverse: (text) => text }
    : undefined;
  if (scenario.name.startsWith("Without inverse styling")) {
    assert.equal(
      steps[first].text,
      'the user opens the plugin picker with "/claude:plugin browse" in pi\'s terminal',
    );
    assert.ok(palette);
    assert.deepEqual(fixture.plugins, [{ market: "tools", name: "app", version: "1.0.0" }]);
    assert.deepEqual(
      fixture.installations,
      ["user", "project"].map((scope) => ({
        name: "app",
        market: "tools",
        scope,
        layers: ["base"],
        local: false,
        enabled: true,
      })),
    );
    // The editor command, lock trace and both saved footprints belong to Pi alone.
    const end = steps.findIndex(
      (s) => s.text === "the plugin picker is closed without a duplicate notice",
    );
    assert.ok(end > first);
    const route = steps.slice(first + 1, end + 1);
    const confirm = scenario.name.endsWith("before removal");
    await replayChoice(Browser, fixture, size, route, undefined, confirm);
    await replayChoice(Browser, fixture, size, route, palette, confirm);
    return;
  }

  if (scenario.name === "Help describes every plugin and marketplace command") {
    const route = sharedHelpSteps(scenario, first);
    return replayEntry(Browser, fixture, size, route, setup, palette);
  }

  if (scenario.name.startsWith("Reset ")) {
    await replayReset(Browser, scenario, first, fixture, size, setup, palette);
    return;
  }

  if (scenario.name.startsWith("Import ")) {
    await replayImport(Browser, scenario, first, fixture, size, setup, palette);
    return;
  }

  return replayScenario(Browser, scenario, fixture, setup, first, size, palette);
}

// From these steps on, only Pi can run the scenario.
const firstOnlyInPi = new Map([
  [
    "Reset identifies the missing marketplace in Local",
    'the browser reports "Project excluded." and "Check claude-plugins.local.json." without reload',
  ],
  [
    "Help leaves a typed or pasted question mark in its field",
    'the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker',
  ],
  // The command heading and flags match. Pi describes its own target resolution and browser paths.
  ["Help distinguishes flags from browser choices", "the plugin browser shows these rows:"],
  [
    "Reset suggests Apply after a successful sweep and failed rebuild",
    'the published plugin "app" of the marketplace "tools" has an unreadable skill file',
  ],
  [
    "Reset rejects a changed target after opening a retry",
    "another process holds the state lock of the project scope",
  ],
  [
    "Reset restores a missing base file after Autoapply refuses an old record",
    'the installation record of the project scope is rewritten as release "0.23.0" wrote it',
  ],
  [
    "Reset leaves both scopes intact when an unreadable user record blocks Project",
    /^the installation record of the project scope is rewritten /u,
  ],
  [
    "Reset refuses aliased roots before showing a destructive action",
    "this project's .pi folder is a symbolic link to pi's agent folder",
  ],
  [
    "Reset removes marked servers without a project installation folder",
    "the mcp.json file of the project scope holds this text, as release 0.19.2 wrote it:",
  ],
  [
    "Reset keeps its result after closing during rebuild",
    "the user confirms reset while the marketplace read is pending",
  ],
  [
    "Reset activates the rebuilt skill and server",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Reset refuses a changed preview",
    "another session prepares these installation records before reset:",
  ],
  [
    "Reset retries only unresolved recovery work",
    "another session prepares these installation records before reset:",
  ],
  [
    "Reset retries only the unfinished scope",
    /^another process holds the state lock of the (?:user|project) scope$/u,
  ],
  [
    "Reset reviews the incompatible scopes after Browse opens",
    "another session prepares these installation records before reset:",
  ],
  [
    "Reset honors a single choice during recovery",
    "another session prepares these installation records before reset:",
  ],
  [
    "Reset refuses an unsafe recovery without losing the other result",
    "another session damages this project file before reset:",
  ],
  [
    "Import retries the failed scope after a lock is released",
    "another process holds the state lock of the user scope",
  ],
  ["Import drops a resolved retry", "another process holds the state lock of the project scope"],
  [
    "Import still reports a slow operation after close",
    "the user starts import while the project settings read is pending",
  ],
  [
    "Import returns to Settings without changing either scope",
    "both scopes' declarations and staged files are unchanged",
  ],
  [
    "Apply stops when a disable moves from Base to Local",
    "a config in scope project and layer local, with these plugins:",
  ],
  [
    "Apply stops for a changed destructive plan after an extra disable",
    "a config in scope project and layer base, with these plugins:",
  ],
  [
    "Apply stops for a changed destructive plan after a swapped target",
    "a config in scope project and layer base, with these plugins:",
  ],
  [
    "Apply stops for a changed destructive plan in another scope",
    "a config in scope user and layer base, with these plugins:",
  ],
  [
    "Apply preserves a completed scope after a failure",
    "another process holds the state lock of the user scope",
  ],
  [
    "Closing during Apply keeps one result",
    "the user confirms while the configuration read is pending",
  ],
  [
    "Pending reload activates the changes once for a new plugin",
    'the user presses "Ctrl+R" in the plugin browser, which reloads pi',
  ],
  [
    "Pending reload activates the changes once after a busy session",
    'the user presses "Ctrl+R" in the plugin browser, which pi refuses with this message:',
  ],
  [
    "Apply Retry returns to the unfinished scope for review after a failure",
    "another process holds the state lock of the user scope",
  ],
  [
    "Apply Retry returns to the unfinished scope for review with newly destructive work",
    "another process holds the state lock of the user scope",
  ],
  [
    "Apply Retry returns to the unfinished scope for review when the work is already done",
    "another process holds the state lock of the user scope",
  ],
  ["Autoapply changes only the clicked cell", "the git host receives no request"],
  ["Autoapply ignores a canceled or misplaced click", "the git host receives no request"],
  [
    "Autoapply ignores Project until Pi trusts it",
    'the "claude-plugins.local.json" file of the project scope sets autoapply to on and holds nothing else',
  ],
  // D-PBT-03 gives Inherit its typed command in Messages.
  [
    "Autoapply reports a shadowed save in Messages",
    'the user presses "Space Escape Left" in the plugin browser',
  ],
  ...[
    "Autoapply shows the winning file after each change",
    "Autoapply keeps the winning file under an override",
  ].map((name) => [
    name,
    'the "claude-plugins.json" file of the user scope sets autoapply to on and holds nothing else',
  ]),
  [
    "Reinstall keeps the action visible while the user pages through omissions",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "An undeclared marketplace names the plugin that keeps it",
    'the user presses "Right Enter" in the plugin browser',
  ],
  [
    "A retained marketplace refreshes its holders after another change",
    'the user presses "Right Enter" in the plugin browser',
  ],
  [
    "Uninstall asks again for a new dependent",
    'the user has run "/claude:plugin install two@spare --scope project"',
  ],
  ["Removing a marketplace asks again for a new dependent", "the plugin browser shows these rows:"],
  [
    "Removal keeps its confirmation when only dependent order changes",
    "the plugin browser shows these rows:",
  ],
  ["A marketplace whose catalog is broken can still go", "the plugin browser shows these rows:"],
  [
    "Install asks before it overrides a disabled setting",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Retry asks again when Local turns the plugin off",
    "the other process releases the state lock of the user scope",
  ],
  [
    "A batch identifies the plugins it will turn on",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Space changes a plugin without leaving the list",
    'the user presses "Space" while the read of the plugin is pending',
  ],
  [
    "Info that opened during a fetch shows what the fetch got",
    'the user presses "Enter" while the read of the plugin is pending',
  ],
  [
    "Closing the browser lets the running plugin finish and starts no other",
    'the user presses "Enter" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"',
  ],
  [
    "Closing during a marketplace change leaves its result in Messages",
    "the user starts the marketplace command while its first read is pending",
  ],
  [
    "Autoupdate Retry keeps a scope that never started",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Autoupdate Retry skips a successful scope that changed again",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Prune reports saved data it could not delete",
    "the installation record of the user scope holds these plugins:",
  ],
  [
    "Uninstall names every removed plugin whose saved data may remain",
    "the installation record of the project scope holds no plugins",
  ],
  [
    "Reinstall reports a saved data cleanup failure",
    "the installation record of the project scope holds these plugins:",
  ],
  [
    "A bulk reinstall reports the plugin whose saved data may remain",
    'the reinstall has removed the data directory of "lib@tools" from the project scope',
  ],
  [
    "A removed marketplace reports undeleted saved data",
    "the project scope holds no marketplace record",
  ],
  [
    "A successful automatic update warns about every omitted component",
    'the user presses "Enter" in the plugin browser',
  ],
  [
    "Reinstall asks again when the offered plugin loses another component",
    'the marketplace "tools" offers these plugins:',
  ],
  [
    "Ctrl+A moves to the start before Actions can open",
    'the user presses "Ctrl+A" in the search field',
  ],
  [
    "Removing the last selected plugin leaves no install action",
    'the user presses "Space" in the plugin browser',
  ],
  [
    "Space removes a plugin from Selected plugins",
    'the user presses "Space" in the plugin browser',
  ],
  [
    "Retry asks before reinstalling without Keep data",
    'the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the user scope',
  ],
  [
    "Retry asks before reinstalling the remaining plugins",
    'the user presses "Home Right End Up Enter" in the plugin browser',
  ],
  [
    "Prune refuses a new orphan after a dry run",
    'the user has run "/claude:plugin uninstall tool@tools --scope user"',
  ],
  [
    "Disabled details open Configure options for the selected scope",
    'the user presses "Down Enter End Up" in the plugin browser',
  ],
  [
    "Explicit Enable asks even for an unset optional default",
    "the user presses enter to open the plugin options",
  ],
  [
    "Space enables without a form",
    'the browser reports "✓ Enabled app." and "❯ ● app (installed)" with reload',
  ],
  [
    "A late result cannot replace another page",
    "the user confirms while the companion read is pending",
  ],
  ["An unset option needs no consent to a partial install", "the plugin browser shows these rows:"],
  [
    "A detail install asks for a missing required value",
    "the user presses enter to open the plugin options",
  ],
  [
    "Optional-only detail install goes straight to Configure options",
    'the browser reports "✓ Installed app." and "❯ Info" with reload',
  ],
  [
    "A detail install accepts a default for a required value",
    'the browser reports "✓ Installed app." and "❯ Info" with reload',
  ],
  [
    "A detail install accepts a saved requirement while a sibling is unset",
    'the browser reports "✓ Installed app." and "❯ Info" with reload',
  ],
  [
    "A detail install skips a requirement declared only by a dependency",
    'the browser reports "✓ Installed app." and "❯ Info" with reload',
  ],
  [
    "Marked installation never opens Configure",
    'the browser reports "✓ Installed app." and "No plugins to install." with reload',
  ],
  [
    "Marked installation of several plugins also skips Configure",
    'the browser reports "✓ Installed 2 plugins." and "No plugins to install." with reload',
  ],
  ["Retry of a failed removal asks again", "the project scope holds no marketplace record"],
  [
    "Two configurations ask which declaration goes",
    "the base config bytes of the user scope are unchanged",
  ],
  [
    "Removing a marketplace asks with Cancel selected and names what goes",
    "the user scope holds no plugin data",
  ],
  [
    "Updating the marketplaces of one scope leaves the other alone",
    'the user presses "Escape Left Left Left Left Enter" in the plugin browser',
  ],
  ["A refreshed catalog renews the counts and the offers", "the plugin browser shows these boxes:"],
  // The pin has no other Pi, so nothing there settles the second failure.
  [
    "A failure that was settled offers no Retry",
    "another process holds the state lock of the project scope",
  ],
  // The pin has no companion probe, so its notice takes one row.
  [
    "A click works while an install notice of two rows shows",
    'the browser reports "✓ Installed app." and "❯ Info" with reload',
  ],
  // The pin moves by the plugins of the shown page, so it skips some where the next
  // page has room for fewer of them.
  [
    "Page keys leave out no plugin where only some have a description",
    'the user presses "PgDn" in the plugin browser',
  ],
  // The next key hides the plugin with the marker. Pi then marks the row that
  // takes its place, and the pin marks the first row.
  [
    "A scope change keeps the cursor on its plugin",
    'the user presses "Ctrl+S" in the plugin browser',
  ],
  // The pin forgets the plugin with the marker while the list is empty.
  [
    "Clearing a zero-match filter restores the choices and the row",
    'the user presses "Down Ctrl+F End Up Enter Escape" in the plugin browser',
  ],
  [
    "Open plugin is gone when the catalog lost the plugin",
    'the marketplace "tools" stops offering the plugin "app"',
  ],
  // The pin makes its catalog and its messages anew for each browser.
  [
    "Messages survive closing the browser and end with a reload",
    'the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker',
  ],
  [
    "A remote plugin works after Fetch, Install and Reload now",
    'the user opens the plugin picker with "/claude:plugin browse" in pi\'s terminal',
  ],
  [
    "Several plugins work after a search, an install and Reload now",
    'the user opens the plugin picker with "/claude:plugin browse" in pi\'s terminal',
  ],
  [
    "Four operations in one browser need one Reload now",
    'the user opens the plugin picker with "/claude:plugin browse" in pi\'s terminal',
  ],
  ["Info shows which components Pi leaves out", "the user quits pi after browsing"],
  ["Info names the variables that a server does not get", "the user quits pi after browsing"],
  ["Info names the state of an installed server (BLT-05)", "the user quits pi after browsing"],
  [
    "Disabling a plugin takes the state of its server out of Info (BLT-05)",
    "the user quits pi after browsing",
  ],
  ["Info names the reasons of an unavailable plugin", "the user quits pi after browsing"],
  // The pin words this note differently.
  ["Info names the options that are not set", 'the user presses "End Enter" in the plugin browser'],
  // The pin has no companion probe, so its result names none.
  [
    "Info marks a companion extension that is not loaded",
    'the browser reports "requires pi-subagents" and "Install pi-subagents" with reload',
  ],
  [
    "Leaving Force install without confirming starts no command",
    "the user quits pi after browsing",
  ],
  [
    "Info of a plugin that was not fetched says what is unknown",
    "the user quits pi after browsing",
  ],
  [
    "A quoted search lists the same plugins in the same order as the search command",
    "the user quits pi after browsing",
  ],
]);

function sharedSteps({ name, steps }, first) {
  const tail = firstOnlyInPi.get(name);
  const end =
    tail === undefined
      ? steps.length
      : steps.findIndex(
          (s, i) => i > first && (tail instanceof RegExp ? tail.test(s.text) : s.text === tail),
        );
  assert.ok(end > first, tail);
  // Only the first operation of the pin fails, so there is no lock to release.
  const shared = steps
    .slice(0, end)
    .filter((s) => !s.text.startsWith("the other process releases the state lock of "));
  // The first Pi-only action interrupts these journeys before the next Then.
  const marked = new Map([
    ["Info that opened during a fetch shows what the fetch got", "Fetch"],
    ["Install asks before it overrides a disabled setting", "Install"],
    ["Closing the browser lets the running plugin finish and starts no other", "Install 3 plugins"],
    ["A batch identifies the plugins it will turn on", "Install 3 plugins"],
    ["Space changes a plugin without leaving the list", "● lib (installed)  @tools  [project]"],
  ]).get(name);
  if (
    [
      "Reset identifies the missing marketplace in Local",
      "Removing a marketplace asks again for a new dependent",
      "Removal keeps its confirmation when only dependent order changes",
      "A marketplace whose catalog is broken can still go",
      "An undeclared marketplace names the plugin that keeps it",
      "A retained marketplace refreshes its holders after another change",
    ].includes(name)
  ) {
    shared.push({ text: 'the removal question highlights "Cancel"' });
  }

  if (marked) {
    shared.push({ text: `the plugin browser marks the row "${marked}"` });
  }

  return shared;
}

async function replayScenario(Browser, scenario, fixture, setup, first, size, palette) {
  const steps = sharedSteps(scenario, first);
  if (delayedInstalls.has(scenario.name)) {
    size.columns = 240;
    assert.ok(steps[first].text.endsWith(", 240 columns wide"));
    await replayDelayed(Browser, fixture, size, steps.slice(first + 1), setup, scenario.name);
    return;
  }

  if (scenario.name.startsWith("A refused marketplace")) {
    const competition = steps.findIndex((s) => s.text === competingInstall);
    assert.ok(competition > first);
    assert.equal(
      await replayEntry(Browser, fixture, size, steps.slice(first + 1, competition), setup),
      8,
    );

    // No reference submit models a competing writer. Open its installed record
    // in a separate browser before replaying the actual Back presses.
    const updated = fixtureFor([...setup, steps[competition]]);
    assert.deepEqual(updated.installations, [
      {
        name: "app",
        market: "tools",
        scope: "project",
        local: false,
        enabled: true,
        layers: ["base"],
      },
    ]);
    const refusal = steps.findIndex((s) =>
      s.text.startsWith('the browser reports "Already installed'),
    );
    assert.ok(refusal > competition);
    const detail = steps[refusal + 1];
    const rows = detail.argument.docString.content.split("\n");
    assert.equal(rows.pop(), "⊘ Already installed in project scope: app.");
    const restored = [
      { text: 'the user presses "Right Right Down Enter Enter Enter" in the plugin browser' },
      { text: detail.text, argument: { docString: { content: rows.join("\n") } } },
      ...steps.slice(refusal + 2),
    ];
    await replayEntry(Browser, updated, size, restored, setup);
    return;
  }

  const race = scenario.name.startsWith("Uninstall stops when");
  if (race || scenario.name.startsWith("Cancelling a layered")) {
    checkLayers(fixture, !scenario.name.endsWith("adds a retaining layer"), true);
  }

  let start = first;
  for (let end = first + 1; end <= steps.length; end++) {
    if (end === steps.length || steps[end].text.startsWith("the user opens the plugin picker")) {
      size.columns = Number(/(\d+) columns wide/.exec(steps[start].text)?.[1] ?? size.columns);
      await replayEntry(Browser, fixture, size, steps.slice(start + 1, end), setup, palette);
      start = end;
    }
  }

  // Pi alone handles the competing command and refusal. Replay the new
  // question independently, starting with a fresh reference browser.
  if (race) {
    const added = scenario.name.endsWith("adds a retaining layer");
    const next = fixtureFor(added ? [...setup, steps.find((s) => s.text === addLocal)] : setup);
    if (!added) {
      // Removing the plugin declaration leaves Local's marketplace in place.
      next.installations[0].layers = ["base"];
    }

    checkLayers(next, added, false);
    const again = steps.findIndex((s) => s.text.startsWith("the browser reports ")) + 1;
    assert.ok(again > first);
    // Pi asks again by itself, and says above the hints why.
    const question = steps[again];
    const rows = question.argument.docString.content.split("\n");
    assert.equal(rows.pop(), "\u2298 Uninstall preview changed. Review it again. See Messages.");
    const route = [
      { text: 'the user presses "Right Enter End Up Enter End Enter" in the plugin browser' },
      { text: question.text, argument: { docString: { content: rows.join("\n") } } },
      ...steps.slice(again + 1),
    ];
    await replayEntry(Browser, next, size, route, setup);
  }
}

const competingInstall = 'the user has run "/claude:plugin install app@tools --scope project"';
const addLocal = 'the user has run "/claude:plugin install app@tools --scope project --local"';
const dropLocal =
  'the user has run "/claude:plugin uninstall app@tools --scope project --local", which warned';

function checkLayers(fixture, dual, initial) {
  const layers = dual ? ["base", "local"] : ["base"];
  assert.deepEqual(fixture.installations, [
    { name: "app", market: "tools", scope: "project", local: false, enabled: true, layers },
  ]);
  assert.deepEqual(fixture.markets, [
    { name: "tools", scope: "project", layers: initial ? layers : ["base", "local"] },
    { name: "spare", scope: "user" },
  ]);
  assert.deepEqual(fixture.plugins, [{ market: "tools", name: "app", version: "1.0.0" }]);
}

function resizeTerminal(size, text) {
  const resize = /resizes pi's terminal to (\d+) columns and (\d+) rows/.exec(text);
  if (!resize) {
    return false;
  }

  size.columns = Number(resize[1]);
  size.rows = Number(resize[2]);
  return true;
}

function checkTerminal(app, size, text) {
  const auto =
    /^the browser reports "(❯ (?:Enable|Disable) autoupdate[^"]*)" and "([^"]+)" without reload$/u.exec(
      text,
    );
  if (auto) {
    const lines = plainLines(app);
    assert.ok(
      auto.slice(1).every((part) => lines.some((row) => row.includes(part))),
      JSON.stringify(lines),
    );
    assert.ok(!app.notice);
    return true;
  }

  if (text === 'the browser reports "○ lib@tools [project]" and "Version: 1.0.0" without reload') {
    assert.deepEqual(sharedRows(app).slice(0, 3), [
      "‹ Info",
      "○ lib@tools [project]",
      "Version: 1.0.0",
    ]);
    assert.ok(!app.notice);
    return true;
  }

  if (text === 'the browser reports "Status: unavailable" and "⊘ source missing" without reload') {
    const rows = sharedRows(app);
    assert.ok(
      rows.includes("Status: unavailable") && rows.includes("⊘ source missing"),
      rows.join("\n"),
    );
    assert.doesNotMatch(rows.join("\n"), /reload|Install/u);
    return true;
  }

  if (text === 'the browser reports "❯ Install" and "Agents · supported" without reload') {
    const rows = sharedRows(app);
    for (const line of [
      "❯ Install",
      "Agents · supported",
      "Skills · supported",
      "Scope: Project (this repository)",
      "Configuration: (x) Base  ( ) Local",
    ]) {
      assert.ok(rows.includes(line), rows.join("\n"));
    }

    assert.ok(!app.notice);
    return true;
  }

  const dimensions = /the plugin picker terminal is (\d+) columns by (\d+) rows/.exec(text);
  if (dimensions) {
    assert.deepEqual([size.columns, size.rows], dimensions.slice(1).map(Number));
    return true;
  }

  const guard = /the browser shows the resize message for (\d+) columns and (\d+) rows/.exec(text);
  if (guard) {
    const lines = app
      .render()
      .slice(0, 4)
      .map((line) => stripVTControlCharacters(line).trim());
    assert.deepEqual(lines, [
      "",
      "Plugin browser",
      "Resize to at least 60 columns × 20 rows.",
      "Current: " + guard[1] + " × " + guard[2] + ". Escape closes.",
    ]);
    return true;
  }

  const header = /the browser shows its (compact|wide) header and the "(.+)" description/.exec(
    text,
  );
  if (!header) {
    return false;
  }

  const compact = header[1] === "compact";
  assert.equal(size.columns, compact ? 79 : 80);
  assert.equal(
    stripVTControlCharacters(app.render()[1]).trim(),
    compact
      ? "Plugins  ‹ Browse 1/6 ›" + " ".repeat(45) + "⡇⠶⢿⡾⢷⡿⠉⢸"
      : "Plugins  Browse  Installed  Marketplaces  Pending  Messages  Settings",
  );
  assert.deepEqual(sharedRows(app), [
    compact ? "❯ ○ app  @tools  [project]" : "❯ ○ app (available)  @tools  [project]",
    ...(header[2] === "empty" ? [] : [header[2]]),
    "1\u20131 of 1",
  ]);
  return true;
}

function ignoredInput(app, text) {
  const inputs = {
    "the user presses enter on the read-only info page": ["\r"],
    "the terminal sends enter and up to the hidden form": ["\r", "\x1b[A"],
    "the terminal sends an enter release and a secondary mouse button report": [
      "\x1b[13;1:3u",
      "\x1b[<2;4;8M",
    ],
  };
  const [, key] =
    /^the user presses "(.+)" in the plugin browser, which changes nothing$/u.exec(text) ?? [];
  if (!key && !Object.hasOwn(inputs, text)) {
    return false;
  }

  assert.ok(!key || Object.hasOwn(pickerKeys, key), key);
  const original = app.render().map(stripVTControlCharacters);
  for (const input of key ? [pickerKeys[key]] : inputs[text]) {
    app.handleInput(input);
    assert.deepEqual(app.render().map(stripVTControlCharacters), original);
  }

  return true;
}

/** Uses Reload now and says whether the step did. The pin only closes there. */
function reloadInput(app, text, isClosed) {
  const [, verb, target] =
    /^the user (presses|clicks) "(.+)" in the plugin browser, which reloads pi$/u.exec(text) ?? [];
  if (!verb) {
    return false;
  }

  if (verb === "presses") {
    pressKeys(app, target, isClosed);
  } else {
    clickAt(app, pointerCell(plainLines(app), target));
  }

  assert.ok(isClosed(), text);
  return true;
}

/** Types or pastes a text and says whether the step did. */
function typeInput(app, text) {
  const [step, verb, , typed, ignored] =
    /^the user (types|pastes) (["'])(.+)\2(?: one key at a time)? in the plugin browser(, which changes nothing)?$/u.exec(
      text,
    ) ?? [];
  const key = /^the user presses "(.+)" in the (?:search|source) field$/u.exec(text)?.[1];
  if (key) {
    assert.ok(app.editing && Object.hasOwn(pickerKeys, key), key);
    app.handleInput(pickerKeys[key]);
    app.render();
  }

  if (!step) {
    return key !== undefined;
  }

  const before = app.render();
  const content = pickerText(typed);
  // Pi hands over a paste in one call and typed text one character at a time.
  for (const input of verb === "pastes" ? [pickerPaste(content)] : content) {
    app.handleInput(input);
    // The pin acts on the items of its last frame.
    app.render();
  }

  assert.equal(isDeepStrictEqual(app.render(), before), ignored !== undefined);
  return true;
}

/** Sends one pointer event to the pin. A press or a release alone changes no text here. */
function pointAt(app, cell, type, button = "left", wheelDelta) {
  app.handleMouse({ type, button, ...cell, wheelDelta });
  // The pin acts on the targets of its last frame.
  app.render();
}

function clickAt(app, cell, button) {
  // Pi adds the click after a release that did not move.
  for (const type of ["press", "release", "click"]) {
    pointAt(app, cell, type, button);
  }
}

function useScrollbar(app, size, part, to) {
  const lines = plainLines(app);
  const from = scrollbarCell(lines, size.columns, part);
  const last = to ? scrollbarCell(lines, size.columns, to) : from;
  pointAt(app, from, "press");
  if (to) {
    pointAt(app, last, "drag");
  }

  pointAt(app, last, "release");
}

const plainLines = (app) => app.render().map(stripVTControlCharacters);

// Each pattern stands with what it does to the pin. The last group of a pattern
// is set when the step says that nothing changes.
const pointerSteps = [
  [
    /^the user clicks "(.+)"(?: in the plugin browser| with the (\w+) button)(, which changes nothing)?$/u,
    (app, _size, text, button) => clickAt(app, pointerCell(plainLines(app), text), button),
  ],
  [
    /^the user moves the pointer over "(.+)"(, which changes nothing)$/u,
    (app, _size, text) => pointAt(app, pointerCell(plainLines(app), text), "move", "none"),
  ],
  [
    /^the user (presses|drags|releases) the pointer (?:on|to) "(.+)"(, which changes nothing)?$/u,
    (app, _size, verb, text) => {
      const type = { presses: "press", drags: "drag", releases: "release" }[verb];
      pointAt(app, pointerCell(plainLines(app), text), type);
    },
  ],
  [
    /^the user turns the wheel (up|down) over the plugin browser(, which changes nothing)?$/u,
    (app, size, way) =>
      pointAt(app, { x: 8, y: size.rows >> 1 }, "wheel", "none", way === "up" ? -1 : 1),
  ],
  [
    /^the user drags the scrollbar thumb to the (\w+)(, which changes nothing)?$/u,
    (app, size, to) => useScrollbar(app, size, "thumb", to),
  ],
  [
    /^the user presses the scrollbar (\S+)(, which changes nothing)?$/u,
    (app, size, part) => useScrollbar(app, size, part),
  ],
];

/** Replays a pointer step and says whether the step was one. */
function pointerInput(app, size, text) {
  for (const [pattern, run] of pointerSteps) {
    const match = pattern.exec(text);
    if (match) {
      const before = plainLines(app);
      run(app, size, ...match.slice(1));
      const single = text.includes(" the pointer ") && !match.at(-1);
      if (!single) {
        assert.equal(isDeepStrictEqual(plainLines(app), before), match.at(-1) !== undefined, text);
      }

      return true;
    }
  }

  return false;
}

function hints(app) {
  return app
    .render()
    .slice(-2)
    .map((line) => stripVTControlCharacters(line).trim());
}

/** Checks what a field, the hints or the scrollbar show. */
async function checkSearch(app, size, text, argument) {
  const events = [
    { kind: "resize", ...size },
    { kind: "output", text: app.render().join("\r\n") },
  ];
  const field = /^the search field (shows|keeps) (["'])(.+)\2$/u.exec(text);
  const source = /^the source field shows "(.+)"$/u.exec(text);
  const bar = /^the scrollbar shows "(.+)"$/u.exec(text);
  if (field) {
    assert.deepEqual(await searchField(events), {
      focused: field[1] === "shows",
      text: pickerText(field[3]),
    });
  } else if (source) {
    assert.deepEqual(await sourceField(events), { focused: true, text: pickerText(source[1]) });
  } else if (text === "the plugin browser has no search field") {
    assert.equal(await searchField(events), undefined);
  } else if (bar || text === "the plugin browser has no scrollbar") {
    assert.equal(await scrollbar(events), bar?.[1] ?? "");
  } else if (text === "the plugin browser shows these controls:") {
    const lines = app.render().map(stripVTControlCharacters);
    assert.deepEqual(pickerControls(lines), argument.docString.content.split("\n"));
  } else if (text === "the plugin browser shows no control") {
    assert.deepEqual(pickerControls(app.render().map(stripVTControlCharacters)), []);
  } else if (text === "the plugin browser shows these boxes:") {
    assert.deepEqual(pickerBoxes(plainLines(app)), argument.docString.content.split("\n"));
  } else if (text === "the plugin browser shows these hints:") {
    assert.deepEqual(
      hints(app),
      argument.docString.content
        .replace("↑ ↓ navigate · Space deselect · Enter details", "↑ ↓ navigate · Enter select")
        .split("\n"),
    );
  } else {
    return false;
  }

  return true;
}

function checkRange(app, text) {
  const [, range] = /^the list shows the range "(.+)"$/u.exec(text) ?? [];
  if (!range) {
    return false;
  }

  assert.equal(pickerRange(plainLines(app)), pickerText(range));
  return true;
}

function checkMarkedRow(app, text) {
  const [, row] = /^the plugin browser marks the row "(.+)"$/u.exec(text) ?? [];
  if (!row) {
    return false;
  }

  assert.deepEqual(markedRows(sharedRows(app)), ["❯ " + row]);
  return true;
}

function checkStrip(app, text) {
  const [, label] = /^the tab strip names "(.+)"$/u.exec(text) ?? [];
  if (!label) {
    return false;
  }

  assert.equal(stripMessages(plainLines(app)), label);
  return true;
}

/** Writes out a step that presses one key many times, or keys that a slow user presses as well. */
const repeatedKeys = (text) =>
  text
    .replace(
      /^(the user presses ")(\S+)(") (\d+) times( in the plugin browser)$/u,
      (_, start, key, quote, count, end) =>
        start + Array(Number(count)).fill(key).join(" ") + quote + end,
    )
    .replace(/ before the next frame of the plugin browser$/u, " in the plugin browser");

function checkInstalledInfo(app, text) {
  if (text !== 'the browser reports "‹ Info" and "● app@tools [project]" with reload') {
    return false;
  }

  const rows = sharedRows(app);
  assert.deepEqual(rows.slice(0, 2), ["‹ Info", "● app@tools [project]"]);
  assert.equal(rows.at(-1), "Changes applied. Reload now ^R");
  return true;
}

/** Compare the pin's spelling of operands and the flags it already supported. */
function checkCommandHelp(app, text) {
  if (
    text ===
    'the browser reports "refresh all marketplaces in both scopes when no name is given" and "use the Project record if present" without reload'
  ) {
    // The archived reference covers the unnamed case only.
    assert.match(
      sharedRows(app).join(" "),
      /Without a name it works on both scopes, or on the one that --scope names\./u,
    );
    return true;
  }

  const match = /^the plugin browser describes "(.+)" with flags "(.+)"$/u.exec(text);
  if (!match) {
    return false;
  }

  const [, usage, flags] = match;
  const [title, command, ...lines] = sharedRows(app);
  const prior = usage.replace("[on|off|inherit]", "[on|off]").replace("[<name>]", "[name]");
  assert.deepEqual([title, command], ["‹ Command help", prior]);
  const headings = lines.filter((line) => line.startsWith("--"));
  const oldFlags = flags.replace(" <n>", "").replace(" --config KEY=VALUE", "");
  assert.equal(
    headings.join(" ") || "none",
    usage.startsWith("/claude:plugin reinstall ") ? oldFlags.replace("--keep-data ", "") : oldFlags,
  );
  return true;
}

/** Checks a step about the rows of the browser. */
const checkRow = (app, text) =>
  checkCommandHelp(app, text) ||
  checkInstalledInfo(app, text) ||
  checkMarkedRow(app, text) ||
  checkStrip(app, text) ||
  checkRange(app, text);

/** Whether only Pi can go on, because it reads a file or a companion that the pin has not. */
function endsOnlyInPi(fixture, setup, text, keys, checked) {
  if (text.startsWith("the stored project source token")) {
    // Only Pi can replace the persisted token and reject the pending confirmation.
    assert.equal(checked, 2, "check the Project offer and selected form before replacement");
    assert.deepEqual(fixture.markets, [
      {
        name: "tools",
        scope: "project",
        stored: storedSource("https://example.test/m?token=demo?private"),
      },
    ]);
    assert.deepEqual(fixture.plugins, [{ market: "tools", name: "app", version: "1.0.0" }]);
    assert.deepEqual(fixture.installations, []);
    return true;
  }

  if (text === "the user confirms while the configuration read is pending") {
    assert.equal(checked, 1, "check the selected install form before the competing command");
    assert.deepEqual(fixture.installations, []);
    return true;
  }

  // The simulated operation has no companion probe.
  if (text.startsWith('the browser reports "requires pi-subagents"')) {
    assert.equal(checked, 1);
    return true;
  }

  if (
    fixture.plugins.some((p) => p.defaultEnabled === false) &&
    text.startsWith("the installation record of the project scope holds")
  ) {
    assert.equal(checked, 1);
    return true;
  }

  if (text === dropLocal || text === addLocal) {
    assert.equal(checked, 3, "check the form, disclosure and Cancel before the competing command");
    return true;
  }

  // The prototype cannot read the other checkout on a scope change.
  if (
    fixture.markets.some((m) => m.scope === "project") &&
    setup.some((s) => s.text.includes("and a separate info source")) &&
    keys === "Home Right"
  ) {
    assert.equal(checked, 1);
    return true;
  }

  if (text === 'the user confirms "Install" twice in one burst in the plugin picker') {
    // The synchronous prototype has no pending interval.
    assert.equal(checked, 4);
    return true;
  }

  return false;
}

/** Checks a step that holds the text of a page. */
const checkText = (app, text, argument) =>
  checkMessage(app, text, argument) || checkQuoted(app, text, argument);

function checkMessage(app, text, argument) {
  if (text === "the message offers these actions:") {
    assert.deepEqual(
      messageActions(sharedRows(app)),
      pickerText(argument.docString.content).split("\n"),
    );
    return true;
  }

  if (!text.endsWith(" completes this message:")) {
    return false;
  }

  const lines = pickerText(argument.docString.content).split("\n");
  assert.equal(messageText(sharedRows(app)), lines.join(" "));
  return true;
}

function checkQuoted(app, text, argument) {
  if (!text.startsWith("the plugin browser quotes ")) {
    return false;
  }

  const expected = argument.docString.content
    .replaceAll("\\n", "\n")
    .replaceAll("\\u034f", "\u034f")
    .split("\n");
  const rows = sharedRows(app);
  assert.deepEqual(rows, expected);
  return true;
}

function inspectionInput(app, fixture, isClosed) {
  let missing;
  return (text, sequence, checked) => {
    if (text === 'the marketplace "tools" no longer holds the files of the plugin "app"') {
      assert.equal(checked, 1);
      const [offer] = app.plugins;
      assert.equal(offer.name + "@" + offer.market, "app@tools");
      assert.equal(offer.version, "1.0.0");
      assert.equal(offer.scope, "project");
      missing = { ...offer, blocked: true, components: [], reasons: ["source missing"] };
      return true;
    }

    if (text === "the user confirms while the catalog read is pending") {
      assert.equal(checked, 1);
      pressKeys(app, "Enter", isClosed);
      assert.equal(sharedRows(app)[0], "‹ app");
      return true;
    }

    if (
      text ===
      'the user runs "/claude:plugin list" in the same terminal after closing the plugin picker'
    ) {
      assert.ok(isClosed());
      if (fixture.markets.length === 1) {
        assert.equal(checked, 6);
      } else if (fixture.installations[0]?.name === "lib") {
        assert.equal(checked, 16);
      } else {
        assert.equal(checked, fixture.installations.length ? 4 : 12);
      }

      return true;
    }

    if (
      text === 'the first inspection finishes after the second and the user presses "End Enter"'
    ) {
      assert.equal(checked, 2);
      assert.equal(sharedRows(app)[0], "‹ lib");
      pressKeys(app, "End Enter", isClosed);
      return true;
    }

    if (!sequence) {
      return false;
    }

    pressKeys(app, sequence, isClosed);
    if (missing) {
      assert.equal(sequence, "Enter");
      assert.equal(app.page, "operation");
      app.showInspection(missing);
      missing = undefined;
    }

    return true;
  };
}

function effectCheck(app, fixture, steps) {
  const layered = fixture.installations[0]?.enabledLayers;
  const removal =
    !steps.some((s) => s.text.includes(" the pointer ")) &&
    steps.some((s) => s.text === 'the removal question highlights "Uninstall"') &&
    steps.some((s) => s.text === "the installation record of the project scope holds no plugins");
  const cancellation = steps.some((s) => s.text.startsWith("the removal question highlights"));
  const before = structuredClone([app.installations, app.declarations]);
  const checkFiles = filesCheck(app);
  return (text, argument) => {
    if (checkFiles(text)) {
      return;
    }

    if (
      fixture.edits &&
      (text.startsWith("the installation record of ") ||
        text.startsWith("both scopes' declarations"))
    ) {
      checkCancellation(app, text, argument, before);
    } else if (layered) {
      checkLayerChange(app, text, argument, before);
    } else if (removal) {
      checkScopedRemoval(app, text);
    } else if (cancellation) {
      checkCancellation(app, text, argument, before);
    } else if (steps.some((s) => s.text.startsWith("the prune has "))) {
      checkPrune(app, text, argument);
    } else if (fixture.installations.some((p) => p.autoInstalled)) {
      checkDependencyOutcome(app, text, argument);
    } else {
      assert.match(
        text,
        /^(the user starts tracing the confirmation|the terminal has exposed no source credentials|the installation record of |the project scope stages |the agents folder of the project scope holds the file |the (?:base )?config bytes of |the config and installation record bytes of |the git host receives (?:no request|these requests:)|the git host serves the plugin |the staged skills directory|the reinstall has (?:kept the file|removed the data directory) |the staged project skill of "lib(?:-\d\d)?" is unchanged|the "claude-plugins|the browser and typed installations match before and after reload|the user runs "\/claude:plugin list --installed"|the result lists these plugins:|pi's terminal shows this result of the command:|the browser saves the stub server|the running pi has |both scopes' declarations and staged files are unchanged|the user notes both scopes')/,
      );
    }
  };
}

/** The pin installs without a word about a companion, about omissions or what else Pi reports. */
function seedNotes(app, fixture) {
  const [target] = fixture.plugins;
  if (
    fixture.markets.some((m) => m.next) ||
    fixture.duplicate ||
    target?.agents ||
    target?.partial ||
    target?.fetchedSupport?.partial
  ) {
    seedResult(app, fixture);
  }

  if (fixture.failure) {
    seedFailure(app, fixture.failure);
    leaveAfterFailure(app);
  }
}

/**
 * The pin keeps the form or the question of an operation that failed. Pi leaves it, except the
 * pages of Bootstrap and Add marketplace, and the form of an installation or a change of
 * several plugins.
 */
function leaveAfterFailure(app) {
  const handleInput = app.handleInput.bind(app);
  app.handleInput = (input) => {
    const { failNext } = app;
    handleInput(input);
    if (!failNext || app.failNext) {
      return;
    }

    const { notice, detail } = app;
    const { operation, subject } = detail ?? {};
    const changesSeveral = ["update", "reinstall", "prune"].includes(operation) && !subject?.market;
    if (
      operation === "bootstrap" ||
      operation === "marketplace add" ||
      changesSeveral ||
      (operation === "install" && Array.isArray(subject))
    ) {
      return;
    }

    while (["operation", "removal"].includes(app.page)) {
      app.render();
      handleInput(pickerKeys.Escape);
    }

    app.notice = notice;
  };
}

/** What makes the first operation of the scenario fail, with the reason and the causes in Pi. */
function readFailure(setup, steps) {
  // The first failure that the scenario expects names the operation.
  const rows = steps.map(({ argument }) => argument?.docString?.content ?? "").join("\n");
  const [, operation] = /⊘ (\w+(?: marketplace)?) failed(?: for|:) /u.exec(rows) ?? [];
  const lost = setup.flatMap(
    ({ text }) => /^the git host answers 404 for the plugin "(.+)"$/u.exec(text)?.[1] ?? [],
  );
  if (lost.length === 1) {
    const [name] = lost;
    const url = "https://{git host}/acme/" + name + ".git";
    const causes = [
      "404 on " + url,
      "git clone --depth failed: repository-not-found, exit code 128",
      "git printed: Cloning into 'mirror-66356916cc08'...; fatal: repository '" +
        url +
        "/' not found",
      "fetched " + url,
    ];
    return { operation, reason: "source missing", causes };
  }

  if (lost.length > 1) {
    const causes = lost.map((name) => name + "@gits: source missing.");
    return { operation, reason: "source missing", causes };
  }

  const lock = setup
    .map(({ text }) => /^another process holds the state lock of the (\w+) scope$/u.exec(text))
    .find((match) => match !== null)?.[1];
  // A typed folder that does not exist fails without help.
  if (!lock && operation === "Add marketplace") {
    return { operation, reason: "source missing", causes: [] };
  }

  if (!lock) {
    return undefined;
  }

  assert.ok(operation, "no step expects the failure of the operation that needs the lock");
  const causes = [
    `Another pi-claude-marketplace operation is in progress for ${lock} scope (.state-lock). Retry after it completes.`,
    "Lock file is already being held",
  ];
  return { operation, reason: "lock held", causes };
}

function browserInput(app, size, fixture, isClosed) {
  const inspect = inspectionInput(app, fixture, isClosed);
  return (text, sequence, checked) =>
    reloadInput(app, text, isClosed) ||
    typeInput(app, text) ||
    pointerInput(app, size, text) ||
    inspect(text, sequence, checked);
}

async function replayEntry(Browser, fixture, size, steps, setup, palette) {
  let closed = false;
  const app = new Browser(
    undefined,
    () => {
      closed = true;
    },
    () => size,
    "empty",
    palette,
  );
  try {
    seed(app, fixture);
    seedNotes(app, fixture);
    app.render();
    const checkEffect = effectCheck(app, fixture, steps);
    // D-CPL5-05. The pin labels the search result with its installation key.
    const referenceLabels = (text) =>
      fixture.plugins.some((plugin) => plugin.displayName === "Code Review")
        ? text.replace("○ Code Review (available)  @tools", "○ lint (available)  @tools")
        : text;
    let checked = 0;
    const input = browserInput(app, size, fixture, () => closed);
    for (const { text: written, argument } of steps) {
      const text = repeatedKeys(written);
      const press = /^the user presses "(.+)" in the plugin browser$/.exec(text);
      const focus =
        /^the removal question highlights "(Cancel|Uninstall|Remove|Clear|Reset)"$/.exec(text);
      if (endsOnlyInPi(fixture, setup, text, press?.[1], checked)) {
        return;
      }

      if (text.endsWith(" offers these plugins:")) {
        assert.ok(fixture.markets.some((m) => m.next));
      } else if (resizeTerminal(size, text)) {
        app.render();
      } else if (input(text, press?.[1], checked)) {
        continue;
      } else if (focus) {
        assert.equal(closed, false);
        const choice = await removalChoice([
          { kind: "resize", ...size },
          { kind: "output", text: app.render().join("\r\n") },
        ]);
        assert.equal(choice, focus[1]);
        checked++;
      } else if (text === "the plugin browser shows these rows:") {
        assert.equal(closed, false);
        const expected = referenceLabels(pickerText(argument.docString.content));
        assert.deepEqual(sharedRows(app), expected.split("\n"));
        checked++;
      } else if (
        checkTerminal(app, size, text) ||
        ignoredInput(app, text) ||
        checkRow(app, referenceLabels(text)) ||
        (!closed && (await checkSearch(app, size, text, argument))) ||
        checkText(app, text, argument)
      ) {
        assert.equal(closed, false);
        checked++;
      } else if (text === "the plugin picker is closed without a duplicate notice") {
        assert.ok(closed);
      } else {
        checkEffect(text, argument);
      }
    }

    assert.ok(checked > 0);
    return checked;
  } finally {
    app.dispose();
  }
}

// These scenarios need Pi's own modes, files, processes or errors. The
// prototype models none of them.
const onlyInPi = new Set([
  // The archived renderer always reinstalls partially supported plugins.
  "Reinstall skips partially supported plugins until the user chooses Force reinstall",
  "Configure keeps a question mark private",
  "Reset reports a data-only sweep",
  "Reset retains saved options and other owners",
  "Apply waits until the browser displays the selected scope",
  "Apply closes an open marketplace when it removes the record",
  "Apply keeps Configure selected on the remaining User installation",
  "A failed Autoapply message drops Retry when the file already matches",
  "Inherit preserves a Base edit made during the save",
  "Apply keeps a matching version and converges an eligible move",
  "Apply changes no activation for a marketplace alone",
  "Apply stops for a changed destructive plan with a new marketplace holder",
  "Apply stops for a changed destructive plan with a new dependent",
  "Apply keeps a matching plugin and installs a required option without opening Configure",
  "Pending explains a blocked plan without Apply for a held move",
  "Pending explains a blocked plan without Apply for a missing base file",
  "Pending explains a blocked plan without Apply for an invalid layer",
  "Pending explains a blocked plan without Apply for an unreadable record",
  "Pending explains a blocked plan without Apply for a retained workflow",
  "Pending keeps diagnostics beside actionable work in Project",
  "Pending keeps diagnostics beside actionable work in User",
  "Pending includes marketplace changes without plugin rows for an addition",
  "Pending includes marketplace changes without plugin rows for a removal",
  "An Autoapply edit waits until the next load",
  "Autoapply preserves the files after a refusal for a malformed sibling",
  "Autoapply preserves the files after a refusal for a locked target",
  "Autoapply preserves the files after a refusal for a changed generation",
  "Autoapply preserves the files after a refusal for shared roots",
  "Autoapply keeps a late save out of another page",
  "Autoapply recovers after a failed refresh",
  "Retry recognizes a GitHub repository added under its short name",
  "Retry adds a different folder with the same relative path",
  "Retry repairs the missing checkout of a declared marketplace",
  "A plugin declared in neither configuration stays without a Local declaration",
  "A failed refresh after enabling Base leaves the Local value unknown",
  "All configurations warn when an override hides another Base write",
  "A Local write failure names the marketplace already changed in Base",
  "Local only succeeds without Retry when the last declaration disappears",
  "A refused update of all marketplaces names the reset and the untouched record",
  "Retry leaves a replacement marketplace alone",
  "Enable keeps a marketplace name with spaces together in Messages",
  "Retry leaves a replacement declaration alone when the record did not change",
  "Retry leaves autoupdate off for a replacement marketplace",
  "A removal asks again for a new declaration and an unapplied plugin",
  "Removal warns about data saved by a previous uninstall",
  "One session fills an empty browser and empties it again",
  "A removal takes the dependencies that nothing needs any more",
  "A dependency that another plugin needs keeps its marketplace",
  "A removal that cannot tell who needs what is not offered",
  "A removal that ends late closes the page of a plugin that went with it",
  "A removal ends by itself after the browser closes",
  "A removal that stops halfway says what went",
  "A declaration whose plugin is still needed cannot be removed",
  "A plugin that another terminal installs meanwhile is not removed unasked",

  "A switch of all marketplaces writes only what changes a value",
  "A scope that fails is named beside the one that is done",
  "A switch of autoupdate that ends late leaves the page of another marketplace alone",
  "A marketplace that cannot be read keeps its page",
  "A record that no configuration declares offers no autoupdate",
  "One marketplace that cannot be reached does not stop the others",
  "A kept download says that the marketplace was not updated",
  "Retry of several marketplaces goes on after the browser closes",
  "A marketplace that another terminal removes during an update is named",
  "A marketplace update names what happened to its plugins",
  "A marketplace update keeps staging and MCP warnings in Messages",
  "A marketplace update ends by itself after the browser closes",
  "A marketplace update names the plugins that stayed behind",
  "An update that finds nothing new asks for no reload",
  "Adding a marketplace installs the dependency that waited for it",
  "An add ends by itself after the browser closes",
  "An add that ends late leaves the form that the user opened meanwhile",
  "Bootstrap adds nothing when the marketplace has arrived",
  "Retry of Bootstrap adds nothing when the marketplace has arrived",
  "Retry of Bootstrap leaves a marketplace added in Project alone",
  "Bootstrap leaves a marketplace added in Project alone",
  "Bootstrap leaves a marketplace added in User Local alone",
  "A credential in a source stays in its field",
  "A malformed address keeps the password inside the source field",
  "A source reaches the command as it was typed",
  "A source that looks like an option is a source",
  "Messages identifies an Add source that needs the form",
  "A Bootstrap that ends late leaves the view of the user",
  "Bootstrap ends by itself after the browser closes",
  "A description with the words of a lost part hides no lost part in Info",
  "Info behind the form names what a refused update of the same version leaves out",
  "An install after the catalog lost the plugin names the plugin and the reason",
  "Info announces no unsupported content for an update that changes nothing",
  "Info of a current plugin names only what its installation does not name",
  "Info shows the new option of an update without requiring Partial",
  "A fetch after the marketplace is gone names the plugin and the reason",
  "An install after the marketplace is gone names the plugin and the reason",
  "Disabling a plugin whose marketplace is gone names the plugin and the reason",
  "Info names omissions while Update keeps the same declared version",
  "Info names what an update of a plugin without a version leaves out",
  "Info of an update claims nothing about the installation of a disabled plugin",
  "An update after the marketplace is gone names the plugin and the reason",
  "An error that ends an update names the plugins that moved",
  "An error that ends a reinstall asks for a reload",
  "An option without a value is no content that a reinstall left out",
  "A question with one answer names no key that chooses",
  "Enabling a plugin without all its parts names what stays out",
  "Retry of the last plugin shows the offer that needs Partial now",
  "A prune keeps what the user installed and what a disabled plugin needs",
  "A prune that cannot read a plugin's dependencies removes nothing",
  "A prune while another Pi works changes nothing",
  "A bulk update that stops names what it did not start",
  "An update of several plugins says how far it is",
  "The result of a bulk update names each plugin by its cause",
  "A browser below another one knows what the other one started",
  "A browser that opens during an installation says what still runs",
  "A canceled fetch can start again at once",
  "A change that a message led to stays on the page of the plugin",
  "A changed generation blocks the confirmed install",
  "A concurrent install in the same layer is refused without another write",
  "A dependency already installed is reported as skipped",
  "A dependency from another marketplace does not stop the plugins of that marketplace",
  "A dependency that is also checked becomes an explicit installation",
  "A failed fetch keeps the version that was there",
  "A failed fetch shows no credential of its source",
  "A failed install leaves the browser usable",
  "A failed refresh cannot erase the installation result",
  "A held scope fails only its own plugins",
  "A marker that the user moved stays there when the fetch ends",
  "A dependency that another plugin needs cannot go on its own",
  "A declared plugin that comes in as a dependency can still be made explicit",
  "A disabled plugin records no loss that its form did not show",
  "A missing offer in an existing project marketplace prevents fallback",
  "A new dependency of a plugin that needs Partial takes the consent from every plugin",
  "A new version of an enabled dependency takes the consent to Partial from the others",
  "A new version of one plugin takes the consent to Partial from the others",
  "A no-op never reports a new installation",
  "A plugin name cannot forge a row below a failed installation",
  "A refused reload keeps the notice and says what to do",
  "A pending declaration survives installation in another configuration",
  "A plugin that cannot be read keeps its row and its state",
  "A plugin that the scope does not have is named and gets no Partial",
  "A plugin that is declared but not installed can be tried again",
  "A plugin that fails does not stop the others",
  "A plugin that needs a removed one still loads",
  "A plugin that needs Partial and came in as a dependency is named as installed",
  "A plugin that itself needs Partial brings in no plugin that turns out to need it",
  "A plugin that turns out to need Partial is not brought in by the next one",
  "A removal that takes less than the question named goes on",
  "A removal that would take more than the question named asks again",
  "A result after closing waits for the next browser",
  "A result names the parts that a dependency loses",
  "A result never takes the page of a user who went elsewhere",
  "A second action during an installation only says what still runs",
  "A toggle lets the user go elsewhere",
  "An install that finds the plugin unavailable shows the reason",
  "An install warning stays with the installed plugin",
  "An unreadable catalog leaves the other offers usable",
  "An unreadable configuration prevents an install",
  "An update asks again when it would leave out another part than its form showed",
  "An update asks again when it would leave out one more part than its form showed",
  "An update keeps the installed content when the declared version stays the same",
  "An update ends by itself after the browser closes",
  "An update that another plugin holds back says which one",
  "An update that leaves out less than its form showed goes on",
  "An update that stopped halfway says how to repair it",
  "An update whose offer nobody could read asks before it leaves something out",
  "Another scope shows its own offer",
  "Browse hides an invalid project hosted source",
  "Browse hides an invalid user url source",
  "Browse separates addable plugins from installed and unavailable records",
  "Browse with an argument is rejected",
  "Browsing outside the terminal UI is refused with a pointer to list",
  "Cancel names a plugin that came in as a dependency",
  "Cancel stops an install while it downloads",
  "Cancel stops a batch before the next plugin",
  "Canceling a fetch says what was fetched and what was not",
  "Cancelling on the first screen leaves both scopes unchanged",
  "Catalog text cannot forge an action",
  "Closing a browser leaves the fetch of the one below it running",
  "Closing during installation lets the real command finish once",
  "Closing the browser cancels the fetch that runs",
  "Disabling a plugin that an enabled plugin needs names that plugin",
  "Enabling a plugin names the dependencies that came back with it",
  "Info says when nobody can tell which plugins need this one",
  "Install works on a page whose marketplace left the scope meanwhile",
  "Interrupting the browser returns control to Pi",
  "JSON mode directs both browser commands to list",
  "New omissions after the offer stop an ordinary install",
  "Noninteractive browse rejects arguments before opening the browser",
  "One checked remote plugin is fetched before it is installed",
  "A download requires explicit confirmation of unsupported components",
  "Partial covers only the plugins whose content was known",
  "Plugins of a removed marketplace are no longer checked",
  "Print mode leaves both browser commands silent",
  "Reinstall deletes or keeps the saved data as chosen",
  "Reinstall needs no network",
  "Reloading Pi after browser exit leaves one usable browser",
  "Retry after a cancellation fetches only the rest",
  "Retry asks again when Partial would leave out more",
  "Retry asks again when only a hidden part of the source changed",
  "Retry asks about a changed dependency that is disabled in the scope that the user chose",
  "Retry asks again while another plugin of the attempt still needs Partial",
  "Retry asks nothing about a dependency that did not change",
  "Retry brings in no plugin that still needs Partial",
  "Retry changes a dependency that no configuration declares",
  "Retry installs nothing in part when one plugin would lose more",
  "Retry installs only the rest, with the choices of the first attempt",
  "Retry keeps Partial for dependencies that leave out the same",
  "Retry keeps the version of a dependency whose source has a newer one",
  "Retry leaves out what another Pi installed",
  "Retry of a removal keeps the choices and names what goes now",
  "Retry of an update asks again when it would leave out more",
  "Retry after several plugins runs only what is left",
  "Retry of several plugins goes on after the browser closes",
  "Retry repeats a fetch that failed before it named a plugin",
  "Selected plugins shows what the scope of the form offers",
  "The form of an update opens without its source",
  "The plugin command with no subcommand is refused as browse outside the terminal UI",
  "The form of several plugins leaves out a scope that lacks one of them",
  "The question says when nobody can tell which plugins need this one",
  "The result names omissions that came after the consent",
  "The result of a finished action disappears after ten seconds",
  "The row above the hints counts the plugins that are done",
  "The terminal rejects browse arguments before opening the browser",
  "Uninstall deletes or keeps the saved data as chosen",
  "Users can move, search and read Info while an installation runs",
]);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = await scenarios();
  for (const title of [...onlyInPi, ...firstOnlyInPi.keys()]) {
    assert.ok(
      all.some((s) => s.name === title),
      "no such scenario: " + title,
    );
  }

  const wanted = new RegExp(process.argv[2] ?? "");
  const selected = all.filter((s) => !onlyInPi.has(s.name) && wanted.test(s.name));
  assert.ok(selected.length, "empty reference selection");

  await withReference(async ({ renderer }) => {
    const { BrowserPrototype, ansiPalette } = await import(pathToFileURL(renderer).href);
    for (const scenario of selected) {
      await test([scenario.name, ...scenario.example].join(" "), () =>
        replay(BrowserPrototype, scenario, ansiPalette),
      );
    }
  });
}

/** Applies a typed command, and returns the record of a new installation. */
function install(fixture, command) {
  const [, action, plugin, market, scope, flags] = command;
  const record = fixture.installations.find(
    (p) => p.name === plugin && p.market === market && p.scope === scope && !p.isRemoved,
  );
  if (action === "install") {
    if (!fixture.markets.some((m) => m.name === market && m.scope === scope)) {
      assert.ok(
        scope === "project" && fixture.markets.some((m) => m.name === market && m.scope === "user"),
      );
      fixture.markets.push({ name: market, scope });
    }

    const source = fixture.markets.find((m) => m.name === market && m.scope === scope);
    if (record) {
      assert.equal(flags, " --local");
      assert.deepEqual(record.layers, ["base"]);
      record.layers = ["base", "local"];
      source.layers = record.layers;
      return undefined;
    }

    const layers = [flags.includes("--local") ? "local" : "base"];
    source.layers ??= layers;
    const added = {
      name: plugin,
      market,
      scope,
      layers,
      local: flags.includes("--local"),
      enabled: true,
    };
    fixture.installations.push(added);
    return added;
  }

  assert.ok(record);
  if (action === "uninstall") {
    // What the plugin brought in stays, so the record goes only after its dependencies are here.
    record.isRemoved = true;
  } else {
    record.enabled = false;
  }

  return undefined;
}

function pressKeys(app, sequence, isClosed, record) {
  for (const key of sequence.split(" ")) {
    assert.ok(!isClosed() && Object.hasOwn(pickerKeys, key), key);
    app.handleInput(pickerKeys[key]);
    app.render();
    record?.(key);
  }
}

function checkLayerChange(app, text, argument, before) {
  const change =
    /^only the project "(Base|Local)" declaration of "app@tools" changes to (true|false|removed)$/u.exec(
      text,
    );
  if (change) {
    const layer = change[1].toLowerCase();
    const id = "app@tools:project";
    const expected = { ...before[0].get(id).enabledLayers };
    const removed = change[2] === "removed";
    if (removed) {
      assert.ok(Reflect.deleteProperty(expected, layer));
    } else {
      expected[layer] = change[2] === "true";
    }

    for (const records of [app.installations, app.declarations]) {
      const record = records.get(id);
      assert.deepEqual(
        record.layers,
        ["base", "local"].filter((key) => !removed || key !== layer),
      );
      assert.deepEqual(record.enabledLayers, expected);
      assert.equal(record.enabled, removed || change[2] === "true");
    }
  } else if (
    ![
      "the user starts tracing the confirmation",
      "the user quits pi after browsing",
      "the plugin picker attempts to lock the project scope 1 time during confirmation",
      'the staged project skill of "app" is unchanged',
    ].includes(text)
  ) {
    checkCancellation(app, text, argument, before);
  }
}

function checkScopedRemoval(app, text) {
  if (text === "the user starts tracing the confirmation") {
    assert.ok(app.installations.has("app@tools:project"));
    return;
  }

  assert.equal(app.installations.size, 0);
  assert.equal(app.declarations.size, 0);
  assert.ok(
    [
      "the config and installation record bytes of the user scope are unchanged",
      "the installation record of the project scope holds no plugins",
      'the "claude-plugins.json" file of the project scope declares no plugins',
      'the uninstall has removed the data directory of "app@tools" from the project scope',
      "the project scope stages these skills and prompts:",
      "the user quits pi after browsing",
      "the plugin picker attempts to lock the project scope 3 times during confirmation",
    ].includes(text),
    text,
  );
}

function checkCancellation(app, text, argument, before) {
  const record = /^the installation record of the (user|project) scope holds these plugins:$/.exec(
    text,
  );
  if (record) {
    const installed = [...app.installations.values()].filter((p) => p.scope === record[1]);
    assert.deepEqual(
      installed.map((p) => ({
        id: p.name + "@" + p.market,
        version: p.version,
        enabled: String(p.enabled),
      })),
      table({ argument }),
    );
    assert.equal(installed[0].local, false);
  } else if (text === "both scopes' declarations and staged files are unchanged") {
    assert.deepEqual([app.installations, app.declarations], before);
  } else if (text === "the installation record of the project scope holds no plugins") {
    assert.deepEqual([app.installations.size, app.declarations.size], [0, 0]);
  } else {
    // Only Pi owns the saved files.
    assert.equal(text, 'the data directory of "app@tools" in the project scope holds these files:');
  }
}

/** Compares the records and declarations of a scope with those that it had at the first of the steps. */
function filesCheck(app) {
  const remembered = new Map();
  return (text) => {
    const files = /^the files of the (user|project) scope are (remembered|unchanged)$/u.exec(text);
    if (!files) {
      return false;
    }

    const [, scope, state] = files;
    const now = [app.installations, app.declarations].map((records) =>
      structuredClone([...records].filter(([id]) => id.includes(":" + scope))),
    );
    if (state === "remembered") {
      remembered.set(scope, now);
    } else {
      assert.deepEqual(now, remembered.get(scope), scope);
    }

    return true;
  };
}

function checkPrune(app, text, argument) {
  if (text === "the installation record of the user scope holds these plugins:") {
    checkCancellation(app, text, argument);
    return;
  }

  // Only Pi has files and saved data.
  assert.match(
    text,
    /^(the user scope stages these skills and prompts:|the prune has removed the data directory of "(?:lib|old)@tools" from the user scope)$/u,
  );
}

function checkDependencyOutcome(app, text, argument) {
  const records = (scope) =>
    [...app.installations.keys()].filter((id) => id.endsWith(":" + scope)).sort();
  const scope = text.includes("user scope") ? "user" : "project";
  if (text.startsWith("the installation record of ")) {
    assert.deepEqual(
      records(scope),
      table({ argument }).map(({ id }) => id + ":" + scope),
    );
  } else if (text === "both scopes' declarations and staged files are unchanged") {
    for (const target of ["user", "project"]) {
      assert.deepEqual(records(target), ["app@tools:" + target, "lib@tools:" + target]);
    }
  } else if (text.startsWith("the config and installation record bytes of ")) {
    assert.deepEqual(records(scope), ["app@tools:" + scope, "lib@tools:" + scope]);
  } else {
    // Only Pi writes the actual files and loads them.
    assert.match(
      text,
      /^(the staged skills directory of the project scope holds these files:$|the user scope stages these skills and prompts:$|the reinstall has kept the file |the running pi has )/,
    );
  }
}
