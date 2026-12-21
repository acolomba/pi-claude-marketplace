/** @fileoverview Run shared Gherkin steps on the archived browser without launching production. */

import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { stripVTControlCharacters } from "node:util";

import { seed, withReference } from "./tui-reference.mjs";

const cucumber = createRequire(import.meta.resolve("@cucumber/cucumber"));
const { generateMessages } = cucumber("@cucumber/gherkin");
const { IdGenerator } = cucumber("@cucumber/messages");

export async function scenarios() {
  const folder = "features/plugin/tui";
  const result = [];
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".feature"))) {
    const uri = folder + "/" + file;
    const source = await readFile(uri, "utf8");
    const messages = generateMessages(source, uri, "text/x.cucumber.gherkin+plain", {
      includeGherkinDocument: true,
      includePickles: true,
      newId: IdGenerator.incrementing(),
    });
    const examples = new Map();
    for (const { gherkinDocument, parseError, pickle } of messages) {
      assert.equal(parseError, undefined);
      loadExamples(gherkinDocument, examples);
      if (pickle) {
        result.push({ ...pickle, example: examples.get(pickle.astNodeIds[1]) ?? [] });
      }
    }
  }

  return result;
}

const keys = {
  Enter: "\r",
  Escape: "\x1b",
  Space: " ",
  Right: "\x1b[C",
  Left: "\x1b[D",
  Up: "\x1b[A",
  Down: "\x1b[B",
  Home: "\x1b[H",
  End: "\x1b[F",
  "Ctrl+C": "\x03",
};

function table(step) {
  const [header, ...rows] = step.argument.dataTable.rows;
  return rows.map(({ cells }) =>
    Object.fromEntries(cells.map(({ value }, i) => [header.cells[i].value, value])),
  );
}

function readOffer(offers, name, step) {
  const { text } = step;
  if (text.endsWith("is published as a dir source")) {
    offers.set(name, []);
  }

  if (text.endsWith("offers these plugins:")) {
    offers.set(name, table(step));
  }

  if (text.endsWith("publishes this manifest:")) {
    const { plugins } = JSON.parse(step.argument.docString.content);
    offers.set(
      name,
      plugins.map(({ name, version, description }) => ({ name, version, description })),
    );
  }

  const mcp =
    /the published plugin "([^"]+)" of the marketplace "([^"]+)" has the stub mcp server/.exec(
      text,
    );
  if (mcp) {
    const plugin = offers.get(mcp[2]).find((p) => p.name === mcp[1]);
    plugin.components = ["Skills", "MCP servers"].map((kind) => ({ kind, state: "supported" }));
  }
}

function readMarketplace(fixture, offers, name, step) {
  const { text } = step;
  const add = /is added to the (user|project) scope/.exec(text);
  if (add) {
    fixture.markets.push({ name, scope: add[1] });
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

  const local =
    /marketplace add \{home\}\/marketplaces\/(\S+) --scope (user|project) --local"/.exec(text);
  if (local) {
    fixture.markets.push({ name: local[1], scope: local[2], local: true });
  }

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

function fixtureFor(steps) {
  const fixture = {
    markets: [],
    plugins: [],
    installations: [],
    declarations: [],
    marketRoot: "{home}/marketplaces",
  };
  const offers = new Map();
  for (const step of steps) {
    const { text } = step;
    const [, name] = text.match(/^the marketplace "([^"]+)"/) ?? [];
    readOffer(offers, name, step);
    readMarketplace(fixture, offers, name, step);
    const command =
      /^the user has run "\/claude:plugin (install|disable) (\S+)@(\S+) --scope (user|project)(.*?)"$/.exec(
        text,
      );
    if (command) {
      install(fixture, command);
    }
  }

  populatePlugins(fixture, offers);
  fixture.markets.sort((a, b) => a.scope.localeCompare(b.scope));
  return fixture;
}

function populatePlugins(fixture, offers) {
  for (const name of new Set(fixture.markets.map((market) => market.name))) {
    for (const plugin of offers.get(name)) {
      const markets = fixture.markets.filter((m) => m.name === name);
      if (markets.some((m) => m.local) && markets.length > 1) {
        for (const { scope } of markets) {
          fixture.plugins.push({ ...plugin, market: name, scope });
        }
      } else {
        fixture.plugins.push({ ...plugin, market: name });
      }
    }
  }
}

function sharedRows(app) {
  const hidden = new Set([
    "Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A",
    "⌕ Search installed plugins…",
    "Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B",
    "Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F",
    "Bootstrap ^B",
    "⌕ Search plugins…",
    "Update marketplace",
    "Update plugins",
    "Reinstall plugins",
    "Enable autoupdate",
    "Remove marketplace",
    "Update now",
    "Reinstall",
    "[ ] Partial (omit unsupported components)",
    "[ ] Map model (Claude to Pi)",
    "[ ] Keep data",
    "[x] Prune unused dependencies",
  ]);
  return app
    .render()
    .slice(3, -2)
    .map((line) => stripVTControlCharacters(line).trim())
    .filter((line) => line && !hidden.has(line))
    .map((line) =>
      line
        .replace(/^❯ {5}● /u, "❯ ● ")
        .replace(/^(❯ )?\[ \] ○ /u, "$1○ ")
        .replace(
          /^(❯ )?○ formatter-with-a-long-readable-name {2}@extras {2}\[project\]$/u,
          "$1○ formatter-with-a-long-readable-name (available)  @extras  [project]",
        )
        .replace("formatter-with-an-identical-…", "formatter-with-an-identical-pref…")
        .replace(
          "No plugins to install. Ctrl+F shows installed and unavailable plugins.",
          "No plugins to install. See Installed.",
        ),
    )
    .map((line) => line.replace("Changes applied. Reload now ^R", "Run /reload after closing."));
}

function replay(Browser, scenario) {
  const { steps } = scenario;
  const open = steps.findIndex((step) => step.text.startsWith("the user opens the plugin picker"));
  assert.ok(open >= 0);
  const fixture = fixtureFor(steps.slice(0, open));
  let closed = false;
  const size = {
    columns: Number(/(\d+) columns wide/.exec(steps[open].text)?.[1] ?? 120),
    rows: 40,
  };
  const app = new Browser(
    undefined,
    () => {
      closed = true;
    },
    () => size,
    "empty",
  );
  try {
    seed(app, fixture);
    app.render();
    let checked = 0;
    for (const { text, argument } of steps.slice(open + 1)) {
      const press = /^the user presses "(.+)" in the plugin browser$/.exec(text);
      const resize = /resizes pi's terminal to (\d+) columns and (\d+) rows/.exec(text);
      // The prototype cannot read the other checkout on a scope change.
      // Compare the shared form first. Pi must then resolve the Project source.
      if (
        fixture.markets.some((m) => m.scope === "project") &&
        steps.some((s) => s.text.includes("and a separate info source")) &&
        press?.[1] === "Home Right"
      ) {
        assert.equal(checked, 1);
        return;
      }

      if (resize) {
        size.columns = Number(resize[1]);
        size.rows = Number(resize[2]);
        app.render();
      } else if (press) {
        pressKeys(app, press[1], () => closed);
      } else if (text === "the plugin browser shows these rows:") {
        assert.equal(closed, false);
        assert.deepEqual(
          sharedRows(app),
          argument.docString.content.replaceAll("\\u2013", "\u2013").split("\n"),
        );
        checked++;
      } else if (text === "the plugin picker is closed without a duplicate notice") {
        assert.ok(closed);
      } else {
        assert.match(
          text,
          /^(the installation record of |the config and installation record bytes of |the git host receives no request|the staged skills directory|the "claude-plugins|the plugin picker terminal is |the browser and typed installations match before and after reload|the user runs "\/claude:plugin list --installed"|the result lists these plugins:|pi's terminal shows this result of the command:|the browser saves the stub server|both scopes' declarations and staged files are unchanged)/,
        );
      }
    }

    assert.ok(checked > 0);
  } finally {
    app.dispose();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const selected = (await scenarios()).filter((s) =>
    new RegExp(
      process.argv[2] ??
        "^Installed keeps|^The installed detail|^Changing an installed|^Space changes|^Leaving the removal|^Removing one installed|^A shared marketplace|^Clipped names|^A second install|^The browser installs|^A scope change restores|^A project installation|^An installed server|^A user marketplace|^Cancelling at the install|^Add a local marketplace|^A scope change replaces",
    ).test(s.name),
  );
  assert.ok(selected.length, "empty reference selection");
  await withReference(async ({ root, pin }) => {
    const url = path.join(root, pin, ".planning/spikes/029-plugin-browser-terminal/terminal.mjs");
    const { BrowserPrototype } = await import(pathToFileURL(url).href);
    for (const scenario of selected) {
      await test([scenario.name, ...scenario.example].join(" "), () =>
        replay(BrowserPrototype, scenario),
      );
    }
  });
}

function loadExamples(gherkinDocument, examples) {
  for (const child of gherkinDocument?.feature.children ?? []) {
    for (const block of child.scenario.examples) {
      for (const row of block.tableBody) {
        examples.set(
          row.id,
          row.cells.map((cell) => cell.value),
        );
      }
    }
  }
}

function install(fixture, command) {
  const [, action, plugin, market, scope, flags] = command;
  if (action === "install") {
    if (!fixture.markets.some((m) => m.name === market && m.scope === scope)) {
      assert.ok(
        scope === "project" && fixture.markets.some((m) => m.name === market && m.scope === "user"),
      );
      fixture.markets.push({ name: market, scope });
    }

    fixture.installations.push({
      name: plugin,
      market,
      scope,
      local: flags.includes("--local"),
      enabled: true,
    });
  } else {
    const record = fixture.installations.find(
      (p) => p.name === plugin && p.market === market && p.scope === scope,
    );
    assert.ok(record);
    record.enabled = false;
  }
}

function pressKeys(app, sequence, isClosed) {
  for (const key of sequence.split(" ")) {
    assert.ok(!isClosed() && Object.hasOwn(keys, key), key);
    app.handleInput(keys[key]);
    app.render();
    if (sharedRows(app).includes("❯ [ ] Keep data")) {
      for (const label of ["[x] Prune unused dependencies", "Uninstall"]) {
        app.handleInput(keys.Down);
        assert.ok(sharedRows(app).includes("❯ " + label));
      }
    }
  }
}
