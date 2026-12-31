/** @fileoverview Checks isolation of the two Pi browser launchers. */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { truncateToWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { runGit } from "../features/lib/hermetic-git.ts";
import {
  readMarketplaceRecord,
  rewriteMarketplaceRecord,
} from "../features/lib/installation-record.ts";
import { writeLayerMarketplaces, writeLayerPlugins } from "../features/lib/layer-config.ts";
import { writeDependencyAllowance, writeMarketplace } from "../features/lib/path-marketplace.ts";
import { piArguments } from "../features/lib/pi-rpc.ts";
import { hasTuiFrame, PiTuiSession } from "../features/lib/pi-tui.ts";
import { publishOutputStyle } from "../features/lib/published-marketplace.ts";
import { holdStateLock } from "../features/lib/state-lock-holder.ts";

import { cases, referenceDescription } from "./tui-browser-cases.mjs";

const pin = "a0b0e3cbfb846f1d7d836abd227ca34d931dd849";
const repo = path.resolve(import.meta.dirname, "..");
const spike = ".planning/spikes/029-plugin-browser-terminal";
const extension = "extensions/pi-claude-marketplace";
const renderer = `${spike}/terminal.mjs`;

function git(...args) {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    cwd: repo,
    encoding: "utf8",
    timeout: 60_000,
    env: {
      PATH: process.env.PATH,
      GIT_ALLOW_PROTOCOL: "/",
      GIT_SSH_COMMAND: "false",
      GIT_NO_LAZY_FETCH: "1",
      GIT_LFS_SKIP_SMUDGE: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_TERMINAL_PROMPT: "0",
    },
  });
}

const referenceFiles = [
  "package.json",
  renderer,
  `${spike}/support.mjs`,
  `${extension}/edge/args.ts`,
  `${extension}/domain/search-match.ts`,
  `${extension}/edge/flag-catalog.ts`,
  `${extension}/shared/compare-name-scope.ts`,
];

async function verifyTree(tree) {
  for (const file of referenceFiles) {
    const source = path.join(tree, file);
    assert.equal(await realpath(source), source);
    if ((await readFile(source, "utf8")) !== git("cat-file", "blob", `${pin}:${file}`)) {
      throw new Error(`Reference differs from ${pin}: ${file}`);
    }
  }
}

async function temporary(prefix, run) {
  const root = await mkdtemp(prefix);
  try {
    return await run(await realpath(root));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

export async function withReference(run) {
  assert.equal(git("rev-parse", "--verify", `${pin}^{commit}`).trim(), pin);
  return temporary(path.join(tmpdir(), "pi-reference-"), async (root) => {
    const tree = path.join(root, pin);
    const archive = path.join(root, "source.tar");
    await mkdir(tree);
    git("archive", "--format=tar", "--output", archive, pin, "--", ...referenceFiles);
    execFileSync("tar", ["-xf", archive, "-C", tree], { timeout: 60_000 });
    await verifyTree(tree);
    await symlink(path.join(repo, "node_modules"), path.join(tree, "node_modules"), "dir");
    const production = git("rev-parse", "HEAD").trim();
    return run({ root, pin, production, renderer: path.join(tree, renderer) });
  });
}

/** What a marketplace offers now, after it moved on from the version that is installed. */
function currentOffer(plugin, installations) {
  const record = installations.find(
    (p) => p.updateAvailable && p.name === plugin.name && p.market === plugin.market,
  );
  if (!record) {
    return plugin;
  }

  const { candidateVersion, candidateComponents, candidatePartial } = record;
  assert.ok(candidateVersion, "an update needs a version");
  return {
    ...plugin,
    version: candidateVersion,
    components: candidateComponents ?? plugin.components,
    partial: candidatePartial ?? plugin.partial,
    ...(record.candidateOptions && { userConfig: record.candidateOptions }),
  };
}

export const officialName = "claude-plugins-official";
const officialSource = "anthropics/" + officialName;
const officialAddress = "https://github.com/" + officialSource;

function sourceOf(name, stored, root) {
  return name === officialName ? officialAddress : (stored?.display ?? path.join(root, name));
}

/** The offers of marketplaces that `app` has. */
function offersOf(app, plugins) {
  return plugins.map((plugin) => ({
    scope: app.markets.find((market) => market.name === plugin.market).scope,
    description: "",
    sourceType: "path",
    enabled: true,
    components: [{ kind: "Skills", state: "supported" }],
    reasons: [],
    runtimeRequirements: [],
    runtimeWarnings: [],
    optionsUnset: [],
    ...plugin,
  }));
}

/** D-PBT-07. The pin presents unfiltered offers in the order it receives them. */
function sortOffers(plugins) {
  plugins.sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.scope.localeCompare(b.scope) ||
      a.market.localeCompare(b.market),
  );
}

/** The question for a source is no result. The pin counts it as one, and Pi shows it alone. */
function askForSource(app) {
  const notify = app.notify.bind(app);
  app.notify = (text, ...args) => {
    notify(text, ...args);
    if (text === "Enter a marketplace source.") {
      app.messages.shift();
    }
  };
}

/** Gives a marketplace that the pin adds the plugins of its folder. The pin knows none. */
function offerPublished(app, published, sharedCatalog, readded) {
  if (sharedCatalog) {
    // The pin has one catalog per name. Browse shows one offer per scope,
    // while a check and a removal still use the pin's single catalog.
    const rows = app.pluginRows.bind(app);
    app.pluginRows = () =>
      app.tab === 0
        ? rows().flatMap((p) =>
            p.market === sharedCatalog
              ? app.markets
                  .filter((m) => m.name === sharedCatalog)
                  .map((m) => ({ ...p, scope: m.scope }))
              : [p],
          )
        : rows();
  }

  const initial = app.plugins.filter((p) => p.market === readded);
  const notify = app.notify.bind(app);
  const waiting = new Map(published.map(({ name, plugins }) => [name, plugins]));
  app.notify = (...args) => {
    if (readded && !app.markets.some((m) => m.name === readded)) {
      waiting.set(readded, initial);
    }

    for (const { name: market } of app.markets.filter(({ name }) => waiting.has(name))) {
      const plugins = waiting.get(market).map((plugin) => ({ ...plugin, market }));
      app.plugins.push(...offersOf(app, plugins));
      sortOffers(app.plugins);
      waiting.delete(market);
    }

    notify(...args);
  };
}

function reviewedInventory(app) {
  // PR #407. The fixture cancels a required prompt. Shared scenarios record missing keys directly.
  // D-CPL5-05. The inventory keeps catalog spacing. Details use the single-line metadata.
  const inventoryText = new Map();
  for (const plugin of app.plugins) {
    if (plugin.description?.includes("  ")) {
      inventoryText.set(plugin, plugin.description);
      plugin.description = plugin.description.replace(/ +/gu, " ");
    }
  }

  const pluginItem = app.pluginItem.bind(app);
  app.pluginItem = (plugin, options) => {
    const item = pluginItem(plugin, options);
    item.description = inventoryText.get(plugin) ?? item.description;
    if (plugin.installed && (plugin.prompt || plugin.optionsUnset?.length)) {
      item.description = ["{requires config}", item.description].filter(Boolean).join(" ");
    }

    return item;
  };
}

export function seed(app, fixture) {
  app.autoapply = { ...fixture.autoapply };
  app.projectTrusted = fixture.projectTrusted ?? true;
  app.markets = fixture.markets.map(({ stored, autoLayers, ...market }) => ({
    ...market,
    autoLayers: structuredClone(autoLayers),
    source: sourceOf(market.name, stored, fixture.marketRoot),
    // A value of Local wins over that of Base. Without one the name decides.
    auto: autoLayers?.local ?? autoLayers?.base ?? market.name === officialName,
  }));
  app.selectedMarkets = new Set(app.markets.map((market) => market.name));
  app.plugins = offersOf(app, fixture.plugins);
  sortOffers(app.plugins);
  app.installations = new Map(
    fixture.installations.map((record) => {
      const offers = app.plugins.filter(
        (p) => p.market === record.market && p.name === record.name,
      );
      const plugin =
        offers.find((p) => p.scope === record.scope) ??
        offers.find(
          (p) =>
            !fixture.plugins.some(
              (entry) => entry.market === p.market && entry.name === p.name && entry.scope,
            ),
        );
      assert.ok(plugin);
      return [
        record.name + "@" + record.market + ":" + record.scope,
        {
          ...plugin,
          ...structuredClone(record),
          installed: true,
        },
      ];
    }),
  );
  app.plugins = app.plugins.map((plugin) => currentOffer(plugin, fixture.installations));
  reviewedInventory(app);

  // The pin reads no server. It prints the lines of its record, also after an action.
  // Pi gives a server no state while its plugin is disabled, so the lines of the offer remain.
  const setValue = app.setLayerValue.bind(app);
  app.setLayerValue = (record, ...change) => {
    setValue(record, ...change);
    if (record.enabled === false) {
      const offer = app.plugins.find((p) => p.market === record.market && p.name === record.name);
      record.runtimeWarnings = offer.runtimeWarnings;
    }
  };

  // TUI-S68. Only Pi says in the Scope row that Local decides against Base.
  const layerTag = app.layerTag.bind(app);
  app.layerTag = (record) => {
    const tag = layerTag(record);
    const { base = true, local = base } = record.enabledLayers ?? {};
    return tag === " (Base, Local)" && local !== base ? " (Local overrides Base)" : tag;
  };

  // Every message about a plugin leads to it in Pi. That of a refused change offers no Retry.
  const notify = app.notify.bind(app);
  app.notify = (text, error, command, intent, scope) => {
    const isRefused = error && !intent && / stays (?:en|dis)abled: Local /u.test(text);
    const refusal = { detail: { ...app.detail }, target: { ...app.target }, noRetry: true };
    notify(text, error, command, isRefused ? refusal : intent, scope);
  };

  if (fixture.terminalComparison) {
    reviewedHelp(app);
    reviewedNotices(app);
    reviewedForms(app);
    nameDisableLayers(app, fixture.edits);
  }

  nameAutoupdate(app);
  describeBaseWrites(app);
  nameComponents(app);
  nameNeeds(app);
  wordRemoval(app);
  wordUpdate(app);
  wordBulkUpdate(app);
  useDeclaredModels(app);
  wordReinstall(app, fixture.terminalComparison);
  wordBulkReinstall(app);
  wordPrune(app);
  addressOfficial(app);
  offerPublished(app, fixture.published ?? [], fixture.sharedCatalog, fixture.readded);
  askForSource(app);
  app.declarations = new Map([...structuredClone(app.installations), ...fixture.declarations]);
  for (const { name, market, scope, layers, enabledLayers } of fixture.installations) {
    if (!layers) {
      continue;
    }

    const source = app.markets.find((m) => m.name === market && m.scope === scope);
    for (const layer of layers) {
      assert.ok(source.layers.includes(layer));
    }

    for (const records of [app.installations, app.declarations]) {
      const record = records.get(name + "@" + market + ":" + scope);
      assert.deepEqual(record.layers, layers);
      assert.equal(record.installed, true);
      if (layers.length > 1) {
        assert.equal(record.local, false);
        assert.equal(record.version, "1.0.0");
        assert.deepEqual(record.enabledLayers, enabledLayers);
        assert.equal(record.enabled, enabledLayers?.local ?? enabledLayers?.base ?? true);
      }
    }
  }

  if (fixture.edits) {
    app.declarations = editedDeclarations(app, fixture.edits);
  }
}

// The scenario replay checks the archived 26 commands and their historical flags.
// Only paired terminals add the three later entries (which change the scrollbar)
// and use the pin's plain document view for the references visited on return trips.
function reviewedHelp(app) {
  const items = app.items.bind(app);
  app.items = () => {
    const rows = items();
    if (app.page !== "help") {
      return rows;
    }

    assert.equal(rows.at(-1).label, "marketplace noautoupdate");
    return rows.concat(
      ["configure", "help", "marketplace help"].map((operation) => ({
        ...app.action(operation, () => app.go("command-help", { operation })),
        id: "help-action:" + operation,
      })),
    );
  };

  const documents = new Map([
    [
      "browse",
      [
        "/claude:plugin browse",
        "Open the plugin browser with /claude:plugin or /claude:plugin browse.",
        "Takes no scope.",
      ],
    ],
    [
      "marketplace list",
      [
        "/claude:plugin marketplace list",
        "Marketplaces lists configured sources. Alias: marketplace ls.",
        "--scope user|project",
        "Defaults to both scopes.",
      ],
    ],
    [
      "marketplace update",
      [
        "/claude:plugin marketplace update [<name>]",
        "Marketplaces → marketplace → Update marketplace.",
        "--scope user|project",
        "Without --scope, refresh all marketplaces in both scopes when no name is given. When a name is given, use the Project record if present, otherwise User.",
      ],
    ],
  ]);
  const go = app.go.bind(app);
  app.go = (page, detail, ...args) => {
    const paragraphs = page === "command-help" && documents.get(detail.operation);
    return paragraphs
      ? go("document", { title: "Command help", paragraphs }, ...args)
      : go(page, detail, ...args);
  };
}

// D-PBT-11. Only the paired terminals name the file of a pending Disable.
// The scenario replay keeps the original labels of the pin.
function nameDisableLayers(app, edits) {
  if (!edits) {
    return;
  }

  const layers = new Map();
  for (const { scope, layer, plugins } of edits) {
    for (const { plugin, marketplace, enabled } of plugins) {
      if (enabled === "false") {
        layers.set(
          scope + ":Disable " + plugin + "@" + marketplace,
          layer === "local" ? "Local" : "Base",
        );
      }
    }
  }

  const plan = app.pendingPlan.bind(app);
  app.pendingPlan = (scope) =>
    plan(scope).map((row) => {
      const layer = layers.get(row.scope + ":" + row.label);
      return layer ? { ...row, label: row.label + " (" + layer + ")" } : row;
    });
}

/** Config edits happen after installation and change only the desired state. */
function editedDeclarations(app, edits) {
  const replaced = new Set(edits.filter((edit) => edit.layer === "base").map((edit) => edit.scope));
  const declarations = new Map(
    [...app.declarations].filter(([, record]) => !replaced.has(record.scope)),
  );
  for (const { scope, layer, plugins } of edits) {
    for (const { plugin: name, marketplace: market, enabled } of plugins) {
      const offer = app.plugins.find((p) => p.market === market && p.name === name);
      assert.ok(offer && app.markets.some((m) => m.scope === scope && m.name === market));
      const id = name + "@" + market + ":" + scope;
      const previous = declarations.get(id);
      declarations.set(id, {
        ...offer,
        scope,
        enabled: enabled === "true",
        layers: previous ? ["base", "local"] : [layer],
        enabledLayers: { ...(previous && { base: previous.enabled }), [layer]: enabled === "true" },
      });
    }
  }

  return declarations;
}

// D-PBT-10. The scenario replay still checks the original wording. In the
// paired terminals give the pin the reviewed notice before it lays out rows.
function reviewedNotices(app) {
  const notify = app.notify.bind(app);
  const bothPartial = app.plugins.length === 2 && app.plugins.every((plugin) => plugin.partial);
  app.notify = (text, error, command, intent, ...args) => {
    if (!error) {
      text = text.replace(/^(Updated .*|Reinstalled .*) (Content left out: [^.]+\.)$/u, "⚠ $2 $1");
      if (bothPartial && text === "Installed 2 plugins.") {
        text = "⚠ Content left out. " + text;
      }
    }

    notify(text, error, command, intent, ...args);
  };
}

// D-PBT-15 changes only the footer of Selected plugins. D-PBT-16 adds the
// declared options to the offer. Leave wrapping, scrolling and focus to the pin.
function reviewedForms(app) {
  const footer = app.footer.bind(app);
  app.footer = (...args) => {
    const rows = footer(...args);
    if (app.page === "targets") {
      rows[0] = rows[0].replace(" · Enter select", " · Space deselect · Enter details");
    }

    return rows;
  };

  const facts = (plugin) =>
    Object.entries(plugin.candidateOptions ?? plugin.userConfig ?? {}).map(
      ([key, { required, sensitive }]) => {
        const state = key === "mode" && plugin.savedMode ? "set" : "not set";
        return `Option: ${key} (${required ? "required" : "optional"}${sensitive ? ", sensitive" : ""}, ${state})`;
      },
    );
  const info = app.pluginInfo.bind(app);
  app.pluginInfo = (plugin) => {
    const detail = info(plugin);
    detail.paragraphs.push(...facts(plugin));
    return detail;
  };

  const install = app.installInfo.bind(app);
  app.installInfo = (...args) => {
    const { subject } = app.detail;
    const plugin = Array.isArray(subject) ? subject[0] : subject;
    if (!plugin.userConfig) {
      return install(...args);
    }

    const description = plugin.description;
    try {
      plugin.description = [...facts(plugin), description || "No description provided."].join("\n");
      return install(...args);
    } finally {
      plugin.description = description;
    }
  };
}

// D-CPL4-01 makes model selection automatic. Remove only the obsolete control from the pin.
function useDeclaredModels(app) {
  const items = app.items.bind(app);
  app.items = () => {
    const rows = items();
    return app.page === "operation"
      ? rows.filter((row) => !row.toggle || !row.label().endsWith(" Map model (Claude to Pi)"))
      : rows;
  };
}

// The count belongs to the pin. The note also names writes hidden by a Local override.
function describeBaseWrites(app) {
  const action = app.action.bind(app);
  app.action = (label, run, description) => {
    const choice = /^(Enable|Disable) autoupdate \((\d+)\)$/u.exec(label);
    if (app.page !== "market-auto" || app.target.local || !choice) {
      return action(label, run, description);
    }

    const enable = choice[1] === "Enable";
    const others = app.markets.filter(
      (market) =>
        (!app.target.scope || app.target.scope === market.scope) &&
        app.layers(market).length === 2 &&
        market.autoLayers?.local === enable &&
        (market.autoLayers.base ?? app.usual(market, "auto")) !== enable,
    );
    if (others.length) {
      description =
        choice[2] + (enable ? " off." : " on.") + " Also set Base for " + others.length + " more.";
    }

    return action(label, run, description);
  };
}

/** D-PBT-08: Info has the same value, and the page names the deciding configuration. */
function nameAutoupdate(app) {
  const suffix = (market) => {
    if (app.layers(market).length !== 2) {
      return "";
    }

    const { base, local } = market.autoLayers ?? {};
    if (local !== undefined) {
      return " (set in Local)";
    }

    return base === undefined ? " (default)" : " (set in Base)";
  };

  const go = app.go.bind(app);
  app.go = (page, detail, ...args) => {
    if (app.page === "market" && page === "document" && detail.title === "Info") {
      const { market } = app.detail;
      const value = market.auto ? "on" : "off";
      detail.paragraphs.push("Autoupdate:  " + value + suffix(market));
    }

    return go(page, detail, ...args);
  };

  const render = app.render.bind(app);
  app.render = (...args) => {
    const lines = render(...args);
    return app.page === "market"
      ? lines.map((line) =>
          line.includes("Autoupdate:") ? line + suffix(app.detail.market) : line,
        )
      : lines;
  };
}

/**
 * D-PBT-08: the page says `Components:` whatever the state of the plugin is. The pin says
 * `Installed components:` for an installed one, and cuts that row at the same width.
 */
function nameComponents(app) {
  const label = "Installed components: ";
  const render = app.render.bind(app);
  app.render = (width = app.size().columns) =>
    render(width).map((line) => {
      const at = line.indexOf(label);
      if (at < 0) {
        return line;
      }

      const { components } = app.detail.plugin;
      const kinds = (isLost) =>
        components
          .filter(({ state }) => (state === "unsupported") === isLost)
          .map(({ kind }) => kind)
          .join(", ");
      const lost = kinds(true);
      const text = "Components: " + kinds(false) + (lost && " · unsupported: " + lost);
      return line.slice(0, at) + truncateToWidth(text, width - 3, "…");
    });
}

/** The full names of what a record needs. */
const neededBy = ({ dependencies = [], market }) =>
  dependencies.map((id) => (id.includes("@") ? id : id + "@" + market));

/**
 * PBC-04, PBL-06: only Pi says what a plugin needs and which plugins of the scope need
 * it. The words come from the fixture, and the pin wraps and scrolls them.
 */
function nameNeeds(app) {
  const pluginInfo = app.pluginInfo.bind(app);
  app.pluginInfo = (plugin) => {
    const info = pluginInfo(plugin);
    const key = plugin.name + "@" + plugin.market;
    const isHere = app.installations.has(key + ":" + plugin.scope);
    const holders = [...app.installations.values()]
      .filter((record) => isHere && record.scope === plugin.scope && neededBy(record).includes(key))
      .map(({ name, market, enabled }) => name + "@" + market + (enabled ? "" : " (disabled)"));
    const needs = [
      ["Dependencies: ", neededBy(plugin)],
      ["Required by: ", holders],
    ];
    const lines = needs.flatMap(([label, names]) =>
      names.length ? [label + names.toSorted().join(", ")] : [],
    );
    const limit = info.paragraphs.findIndex((line) =>
      /^(?:Compatibility unknown until|Partial cannot override) /u.test(line),
    );
    const end = limit < 0 ? info.paragraphs.length : limit;
    return { ...info, paragraphs: info.paragraphs.toSpliced(end, 0, ...lines) };
  };
}

/**
 * INFO-11: an installation record holds no hook that was left out, so the page of
 * the installed plugin names only the servers.
 */
function keepRecorded(app, id) {
  for (const [key, record] of app.installations) {
    if (key.startsWith(id + ":")) {
      record.components = recordedComponents(record.components);
    }
  }

  // A retry ends on the list of messages, which has no plugin.
  const { plugin } = app.detail ?? {};
  if (plugin) {
    plugin.components = recordedComponents(plugin.components);
  }
}

/** The command names what a partial install left out, and the pin runs no command. */
function nameOmissions(app, { name, market, reasons }) {
  const headline = "Installed " + name + ".";
  const notify = app.notify.bind(app);
  app.notify = (text, error, ...args) => {
    if (error || text !== headline) {
      notify(text, error, ...args);
      return;
    }

    assert.ok(reasons, "the pin cannot word an option without a value");
    keepRecorded(app, name + "@" + market);
    notify(text + " Omitted: " + reasons.toSorted().join(", ") + ".", false, ...args);
  };
}

/**
 * PBL-08: the pin promises that a load disables the plugins that need the removed one,
 * and it names neither them nor what Prune takes. Pi names both in the question and in
 * the result, and says what apply does (APL-D1). The pin keeps its own removal.
 */
function wordRemoval(app) {
  const removalPlan = app.removalPlan.bind(app);
  let named = { unused: [], holders: [] };
  let marketLines = [];
  app.removalPlan = () => {
    const plan = removalPlan();
    if (app.detail.operation === "marketplace remove") {
      marketLines = plan.removed.map((p) => "Uninstalled " + app.pluginId(p) + ".");
      const other = app.target.local ? "Base" : "Local";
      const final =
        !plan.error && !plan.retained.length && !app.layers(plan.market).includes(plan.other);
      const warning =
        "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.";
      // D-PBT-13. On full removal Pi names the surviving dependents of an
      // explicit installation. The pin retains it. Compare the question only.
      const crossMarket = app.markets.some((market) => market.allows === plan.market.name);
      if (crossMarket && plan.retained.some((record) => !record.autoInstalled)) {
        assert.deepEqual(
          plan.retained.map((record) => app.pluginId(record)),
          ["lib@tools"],
        );
        assert.deepEqual(plan.lines.slice(3), ["Will retain:", "  lib@tools"]);
        const { holders } = leftBy(app, plan.retained[0]);
        return {
          ...plan,
          lines: [
            ...plan.lines.slice(0, 3),
            "Will uninstall:",
            "  lib@tools",
            "Still needed by:",
            ...holders.map(({ id }) => "  " + id),
            warning,
            "Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.",
            "Reload after removal to update the active session.",
          ],
        };
      }

      const lines = plan.lines
        .filter((line) => !/^(Dependency installations|Plugins that lose)/u.test(line))
        .map((line) => {
          if (final && line.startsWith("Delete saved data")) {
            return warning;
          }

          const names = (p) => line === "  " + app.pluginId(p);
          const retained = plan.retained.find(names);
          if (crossMarket && retained?.autoInstalled) {
            const removed = plan.removed.map((plugin) => app.pluginId(plugin));
            const remaining = leftBy(app, retained).holders.filter(
              ({ id }) => !removed.includes(id),
            );
            assert.ok(remaining.length);
            return line + " (needed by " + remaining.map(({ id }) => id).join(", ") + ")";
          }

          if (retained) {
            return line + " (declared in " + other + ")";
          }

          return plan.removed.some((p) => p.autoInstalled && names(p))
            ? line + " (unused dependency)"
            : line;
        });
      if (final && !plan.removed.length) {
        lines.push(warning);
      }

      return { ...plan, lines };
    }

    const [record] = app.detail.operation === "uninstall" ? plan.removed : [];
    if (!record) {
      return plan;
    }

    named = leftBy(app, record);
    return { ...plan, lines: questionLines(plan.lines, record.name, named) };
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, ...args) => {
    if (!error && command?.startsWith("/claude:plugin marketplace remove ")) {
      notify(text, error, command, ...args);
      explain(app, marketLines);
      return;
    }

    const isRemoval = /^Uninstalled \S+(?: from \w+ scope)?\.$/u.test(text);
    if (!isRemoval || !command.startsWith("/claude:plugin uninstall ")) {
      notify(text, error, command, ...args);
      return;
    }

    const more = named.unused.length - 3;
    const needing = named.holders.filter(({ enabled }) => enabled).map(({ id }) => id);
    const notes = [
      more > -3 &&
        "Pruned: " + named.unused.slice(0, 3).join(", ") + (more > 0 ? ` and ${more} more.` : "."),
      needing.length > 0 && "Still needed by " + needing.join(", ") + ".",
      app.target.keep && "Data kept.",
    ];
    notify([text, ...notes.filter(Boolean)].join(" "), error, command, ...args);
  };
}

/**
 * PBL-07: only Pi names the versions of an update, on the form as far as it knows them and
 * in the result as its command reports them.
 */
function wordUpdate(app) {
  const items = app.items.bind(app);
  app.items = () => {
    const { operation, subject } = app.detail ?? {};
    const rows = items();
    if (app.page !== "operation" || operation !== "update" || !subject?.market) {
      return rows;
    }

    const { version, updateAvailable, candidateVersion } = subject;
    const line = updateAvailable
      ? "Update available: " + version + " \u2192 " + candidateVersion
      : "Installed and offered: " + version;
    return [app.reference(line), ...rows];
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, intent, ...args) => {
    const isUpdate = /^Updated \S+(?: in \w+ scope)?\.$/u.test(text);
    if (!isUpdate || !command.startsWith("/claude:plugin update ")) {
      notify(text, error, command, intent, ...args);
      return;
    }

    // The pin made a new record. Its intent still has the one from before the update.
    const { version, candidateVersion, name, market } = intent.detail.subject;
    const step = ": " + version + " \u2192 " + candidateVersion + ".";
    const words = omittedWords(intent.detail.subject);
    keepRecorded(app, name + "@" + market);
    const omitted = words.length ? " Omitted: " + words.join(", ") + "." : "";
    notify(text.replace(/\.$/u, step) + omitted, error, command, intent, ...args);
  };
}

/** Gives the newest message lines that only its own page shows, as in Pi. */
function explain(app, lines) {
  const [message] = app.messages;
  const { text } = message;
  Object.defineProperty(message, "text", {
    get: () =>
      app.page === "message" && app.detail.message === message ? [text, ...lines].join("\n") : text,
  });
}

/** The installed plugins that the open form of several plugins covers, in the order of the command. */
function targetsOf(app) {
  const { subject } = app.detail ?? {};
  const { scope, local } = app.target;
  return [...app.installations.values()]
    .filter(
      (p) =>
        (!scope || p.scope === scope) &&
        (!subject || p.market === subject.name) &&
        (!local || app.layers(p).includes("local")),
    )
    .map((p) => structuredClone(p))
    .toSorted((a, b) => a.market.localeCompare(b.market) || a.scope.localeCompare(b.scope));
}

/**
 * An update of several plugins. Only Pi names in the result the plugins that lost content,
 * and only its message says for each plugin what happened to it, in the order of the command.
 */
function wordBulkUpdate(app) {
  const execute = app.execute.bind(app);
  let known = [];
  app.execute = (...args) => {
    known = targetsOf(app).filter((p) => p.updateAvailable);
    execute(...args);
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, ...args) => {
    if (error || !/^\/claude:plugin update(?: @\S+)?(?: --.+)?$/u.test(command)) {
      notify(text, error, command, ...args);
      return;
    }

    const lost = [];
    const lines = known.map((p) => {
      const id = app.pluginId(p);
      const lead = `${id} [${p.scope}]: `;
      if (p.enabled === false) {
        return lead + "disabled. The offered version is recorded, nothing installed.";
      }

      const words = omittedWords(p).join(", ");
      if (app.installations.get(id + ":" + p.scope).version === p.version) {
        return lead + `needs Partial (${words}).`;
      }

      if (words) {
        lost.push(p.name);
        keepRecorded(app, id);
      }

      const left = words && ` Content left out (${words}).`;
      return lead + `${p.version} \u2192 ${p.candidateVersion}.${left}`;
    });
    const rest = lost.length > 3 ? ` and ${lost.length - 3} more` : "";
    const left = lost.length > 0 ? ` Content left out: ${lost.slice(0, 3).join(", ")}${rest}.` : "";
    notify(text + left, error, command, ...args);
    pointToMessages(app);
    explain(app, lines);
  };
}

/** The words of the command for the parts that Pi leaves out of the offered version. */
function omittedWords({ candidatePartial, candidateComponents }) {
  const kinds = ["Hook", "MCP server"].filter(
    (kind) =>
      candidatePartial &&
      candidateComponents.some((c) => c.state === "unsupported" && c.kind.startsWith(kind + ": ")),
  );
  assert.equal(kinds.length > 0, !!candidatePartial, "the pin cannot word what is left out");
  return kinds.map((kind) => "unsupported " + (kind === "Hook" ? "hooks" : "mcp"));
}

/**
 * D-RG17-17: a reinstall deletes the saved data. The pin reinstalls at once, or asks for the
 * configuration alone. Only Pi asks about the data first, says what the offered version leaves
 * out, and names in the result what it kept.
 */
function wordReinstall(app, reviewed) {
  const isForm = ({ operation } = {}) => operation === "reinstall";
  const items = app.items.bind(app);
  app.items = () => {
    const rows = items();
    if (app.page !== "operation" || !isForm(app.detail)) {
      return rows;
    }

    const { subject } = app.detail;
    const words = subject?.market ? omittedWords(subject) : [];
    const plugins = subject?.market ? "plugin's" : "plugins'";
    const added = [
      { ...app.toggle("Keep data", "keep"), match: true },
      app.reference(`Without it, the ${plugins} saved data is deleted.`),
      ...(words.length > 0
        ? [app.reference("The offered version leaves parts out: " + words.join(", ") + ".")]
        : []),
    ];
    if (reviewed && words.length) {
      rows.unshift(
        app.reference("Update available: " + subject.version + " → " + subject.candidateVersion),
      );
      for (const part of subject.candidateComponents.filter(
        (part) => part.state === "unsupported",
      )) {
        added.push(app.reference("⊖ " + part.kind + " · unsupported"));
      }
    }

    // Without a subject each scope runs the command, so no action follows the choices.
    return rows.toSpliced(subject ? -1 : rows.length, 0, ...added);
  };

  const open = app.openOperation.bind(app);
  app.openOperation = (operation, subject, ...args) => {
    const didRun = open(operation, subject, ...args);
    if (isForm({ operation, subject })) {
      app.seekAction = "match";
    }

    return didRun;
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, intent, ...args) => {
    const isDone = !error && text.startsWith("Reinstalled ") && isForm(intent?.detail);
    if (!isDone || !intent.detail.subject?.market) {
      notify(text, error, command, intent, ...args);
      return;
    }

    const { name, market } = intent.detail.subject;
    keepRecorded(app, name + "@" + market);
    const kept = app.target.keep ? " Data kept." : "";
    if (reviewed && text.endsWith(" Unsupported content left out; see Info.")) {
      const words = omittedWords(intent.detail.subject);
      text = text.replace(
        " Unsupported content left out; see Info.",
        " Omitted: " + words.join(", ") + ".",
      );
    }

    notify(text + kept, error, command, intent, ...args);
  };
}

/**
 * A reinstall of several plugins. Only Pi says that it kept their data, and only its message
 * says for each plugin what happened to it, in the order of the command.
 */
function wordBulkReinstall(app) {
  const execute = app.execute.bind(app);
  let known = [];
  app.execute = (...args) => {
    known = targetsOf(app);
    execute(...args);
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, ...args) => {
    if (error || !/^\/claude:plugin reinstall(?: @\S+)?(?: --.+)?$/u.test(command)) {
      notify(text, error, command, ...args);
      return;
    }

    const lines = known.map((p) => {
      const id = app.pluginId(p);
      const lead = `${id} [${p.scope}]: `;
      if (p.enabled === false) {
        return lead + "disabled. Nothing reinstalled.";
      }

      const words = p.updateAvailable ? omittedWords(p).join(", ") : "";
      if (words) {
        keepRecorded(app, id);
      }

      const step = p.updateAvailable
        ? `${p.version} \u2192 ${p.candidateVersion}.`
        : "reinstalled.";
      return lead + step + (words && ` Content left out (${words}).`);
    });
    const isKept = app.target.keep && text.startsWith("Reinstalled ");
    notify(text + (isKept ? " Data kept." : ""), error, command, ...args);
    pointToMessages(app);
    explain(app, lines);
  };
}

/**
 * PBL-09: a prune deletes the saved data of what it removes. Only the form of Pi says so, and
 * only its message has a line for each plugin.
 */
function wordPrune(app) {
  const items = app.items.bind(app);
  app.items = () => {
    const rows = items();
    const isForm = app.page === "operation" && app.detail.operation === "prune";
    const warning = "The saved data of what it removes is deleted.";
    return isForm ? rows.toSpliced(-1, 0, app.reference(warning)) : rows;
  };

  const notify = app.notify.bind(app);
  app.notify = (text, error, command, ...args) => {
    notify(text, error, command, ...args);
    const [, verb, ids] = /^(Would prune|Pruned) \d+ [^:]+: (.+)$/u.exec(text) ?? [];
    if (ids && command.startsWith("/claude:plugin prune ")) {
      const end = verb === "Pruned" ? "removed." : "would go.";
      pointToMessages(app);
      explain(
        app,
        ids.split(", ").map((id) => `${id} [${app.target.scope}]: ${end}`),
      );
    }
  };
}

/** Bootstrap names its source by the short name on the pin, and by the address in Pi. */
function addressOfficial(app) {
  const notify = app.notify.bind(app);
  app.notify = (text, ...args) => {
    for (const market of app.markets.filter(({ source }) => source === officialSource)) {
      market.source = officialAddress;
    }

    notify(text, ...args);
  };
}

/** What Prune takes with a record, and the installed plugins that stay and need the record. */
function leftBy(app, record) {
  const { prune, scope } = app.target;
  const unused = prune ? app.pruneCandidates(scope, [record]).map((p) => app.pluginId(p)) : [];
  const id = app.pluginId(record);
  const holders = [...app.installations.values()]
    .filter((p) => p.scope === scope && neededBy(p).includes(id))
    .map((p) => ({ id: app.pluginId(p), enabled: p.enabled }))
    .filter((holder) => !unused.includes(holder.id));
  return {
    unused: unused.toSorted(),
    holders: holders.toSorted((a, b) => a.id.localeCompare(b.id)),
  };
}

function questionLines(lines, name, { unused, holders }) {
  const states = new Set(holders.map(({ enabled }) => enabled));
  const whom = states.size > 1 ? "for the enabled ones" : "for them";
  const effects = [
    states.has(true) &&
      `The next /claude:plugin apply installs ${name} again ${whom}. If it cannot, it disables them.`,
    states.has(false) && `Enabling a disabled one fails until ${name} is installed again.`,
  ];
  const names = [
    ...unused.map((id) => "  " + id + " (unused dependency)"),
    ...(holders.length ? ["Still needed by:"] : []),
    ...holders.map(({ id, enabled }) => "  " + id + (enabled ? "" : " (disabled)")),
  ];
  return lines.flatMap((line) => {
    if (line.startsWith("Any plugins that require ")) {
      return [...names, ...effects.filter(Boolean)];
    }

    const isData = unused.length > 0 && line.endsWith(" saved plugin data.");
    return [isData ? line.replace(/\.$/u, ", also of the unused dependencies.") : line];
  });
}

function recordedComponents(components) {
  return components.filter((part) => !(part.state === "unsupported" && /^Hook: /u.test(part.kind)));
}

// Only the command outcome is a fixture. The pin owns the operation, focus,
// installed detail, Info, document layout and every subsequent key.
export function seedResult(app, { markets, plugins, installations, missingSource, duplicate }) {
  if (plugins.every((p) => p.scope)) {
    // The prototype stores one catalog per name. Fixture catalogs belong to each
    // record, so give its counter the offers of the record that it is counting.
    const counts = app.marketCounts;
    app.marketCounts = (m) =>
      counts.call(
        {
          plugins: app.plugins.filter((p) => p.scope === m.scope),
          installations: app.installations,
        },
        m,
      );
  }

  if (markets.some((market) => market.next)) {
    const result = app.resultText.bind(app);
    app.resultText = (op, subject, targets, t, ...rest) => {
      if (op !== "marketplace update") {
        return result(op, subject, targets, t, ...rest);
      }

      const selected = app.markets.filter(
        (m) => (!subject || subject.name === m.name) && (!t.scope || t.scope === m.scope),
      );
      const changed = selected.filter((m) => m.next);
      const current = selected.filter((m) => !m.next);
      for (const m of changed) {
        app.plugins = app.plugins.filter((p) => p.market !== m.name || p.scope !== m.scope);
        app.plugins.push(
          ...offersOf(
            app,
            m.next.map((p) => ({ ...p, scope: m.scope, market: m.name })),
          ),
        );
        delete m.next;
      }

      sortOffers(app.plugins);
      if (!subject) {
        const label = (m) =>
          app.markets.some((other) => other.name === m.name && other.scope !== m.scope)
            ? m.name + " [" + m.scope + "]"
            : m.name;
        const names = changed.sort((a, b) => a.scope.localeCompare(b.scope)).map(label);
        return (
          "Updated " +
          names.length +
          " marketplace" +
          (names.length === 1 ? "" : "s") +
          ": " +
          names.join(", ") +
          ". Already up to date: " +
          current.map(label).join(", ") +
          "."
        );
      }

      if (!changed.length) {
        return "Marketplace " + subject.name + " is already up to date.";
      }

      return result(op, subject, targets, t, ...rest);
    };
  }

  if (duplicate) {
    const notify = app.notify.bind(app);
    app.notify = (text, ...args) => {
      if (text === "Another marketplace named tools is added in User scope.") {
        text = text.slice(0, -1) + ", from " + app.markets[0].source + ".";
      }

      notify(text, ...args);
    };
  }

  if (missingSource) {
    // Preserve the available detail and its Back target. Only the inspection
    // receives the new data. The archived browser builds the document.
    const open = app.openOperation.bind(app);
    app.openOperation = (operation, subject) => {
      assert.equal(operation, "install");
      assert.equal(subject.name + "@" + subject.market, "app@tools");
      assert.equal(subject.scope, "project");
      open(operation, subject);
      app.showInspection({ ...subject, ...missingSource });
    };

    return;
  }

  const [target] = plugins;
  if (target?.partial || target?.fetchedSupport?.partial) {
    nameOmissions(app, { ...target, ...target.fetchedSupport });
  }

  const agent = target?.agents;
  const disabled = target?.defaultEnabled === false;
  if (!agent && !disabled) {
    return;
  }

  const requires = "Running agents requires pi-subagents. Install pi-subagents to use them.";
  const headline = "Installed app.";
  const warnings = [
    requires,
    ...installations.map((p) => "Skipped " + p.name + "@tools (already installed)"),
    '⚠ Plugin "app" [project] installed; 1 declared component has a note.',
    'agent source "helper" at "[redacted path]',
  ];
  const notify = app.notify.bind(app);
  app.notify = (text, error, ...args) => {
    assert.equal(text, headline);
    assert.equal(error, false);
    let note = requires;
    if (disabled) {
      for (const records of [app.installations, app.declarations]) {
        records.get("app@tools:project").enabled = false;
      }

      app.reloadScopes.delete("project");
      app.detail.plugin.enabled = false;
      note = "This plugin installs disabled. Choose Enable plugin to use its components.";
    }

    const notes = agent?.length === 2 ? warnings : [note];
    notify([headline, ...notes].join(" "), false, ...args);
    pointToMessages(app);
  };
}

/** TUI-S61: only Pi names Messages first when a result needs more than two rows. */
function pointToMessages(app) {
  const { text } = app.notice;
  Object.defineProperty(app.notice, "text", {
    get: () =>
      wrapTextWithAnsi(text, app.size().columns - 5).length > 2 ? "See Messages. " + text : text,
  });
}

/**
 * Makes the chosen operation of the pin fail as it fails in Pi. The pin has one reason for
 * every failure and no causes, so its open message gets those of the fixture. That of a
 * batch has them for each plugin.
 */
export function seedFailure(app, failure) {
  if (!failure) {
    return;
  }

  const { operation, reason, causes } = failure;
  const notify = app.notify.bind(app);
  app.failNext = !failure.afterBootstrap;
  app.notify = (text, ...args) => {
    if (failure.afterBootstrap && text === "Added marketplace " + officialName + ".") {
      app.failNext = true;
    }

    const generic = ": source unreachable.";
    if (!text.endsWith(generic)) {
      notify(text, ...args);
      return;
    }

    const isPlain = text === operation + " failed" + generic;
    assert.ok(isPlain || text.startsWith(operation + " failed for "), text);
    const { subject } = app.detail;
    const lines = Array.isArray(subject)
      ? subject.flatMap((p) => [`${p.name}@${p.market}: ${reason}.`, ...causes])
      : causes;
    notify(text.slice(0, -generic.length) + ": " + reason + ".", ...args);
    const [message] = app.messages;
    // PBC-05: Pi types `fetch`. With causes the page can scroll, so the comparison could not
    // take back a second row of the longer command.
    message.command = message.command.replace(" info --fetch ", " fetch ");
    explain(app, lines);
  };
}

// Pi loads this entry only in the reference child. Resolve the renderer from
// that child's private archive, never through the working copy.
// fallow-ignore-next-line unused-export -- Pi loads this default export through --extension in the reference child.
export default async function registerReference(pi) {
  const tree = path.resolve("..", "..", pin);
  await verifyTree(tree);
  const { BrowserPrototype, themePalette } = await import(
    pathToFileURL(path.join(tree, renderer)).href
  );
  const fixture = JSON.parse(await readFile("../fixture.json", "utf8"));
  pi.registerCommand("browser-prototype", {
    description: "Open the pinned browser",
    handler: async (_args, ctx) => {
      await ctx.ui.custom(
        (tui, theme, _keys, done) => {
          const app = new BrowserPrototype(
            () => tui.requestRender(),
            () => {
              app.dispose();
              done();
            },
            () => ({ columns: tui.terminal.columns, rows: tui.terminal.rows }),
            "empty",
            themePalette(theme),
          );
          seed(app, fixture);
          seedResult(app, fixture);
          seedFailure(app, fixture.failure);
          return app;
        },
        { overlay: true, overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" } },
      );
    },
  });
}

async function terminal(root, options, run) {
  const home = path.join(root, "home");
  const sandbox = {
    home,
    cwd: path.join(root, "project"),
    agentDir: path.join(home, ".pi", "agent"),
  };
  await mkdir(sandbox.agentDir, { recursive: true });
  await mkdir(sandbox.cwd);
  await writeFile(
    path.join(sandbox.agentDir, "settings.json"),
    JSON.stringify({ theme: options.theme }),
  );
  if (options.projectTrusted === false) {
    await writeFile(
      path.join(sandbox.agentDir, "trust.json"),
      JSON.stringify({ [await realpath(sandbox.cwd)]: false }),
    );
  }

  const tui = await PiTuiSession.start({
    sandbox,
    reference: options.reference,
    variables: {
      TERM: "xterm-256color",
      COLORTERM: "truecolor",
      // Git gets the address that `publishOfficial` replaces, and no ssh starts.
      CLAUDE_CODE_PLUGIN_PREFER_HTTPS: "1",
      ...(options.unstyled && { FORCE_COLOR: "0" }),
      ...(options.noColor && { NO_COLOR: "1" }),
    },
    columns: options.columns,
    rows: options.rows,
    stopMs: 5000,
    git: {
      NODE_EXTRA_CA_CERTS: "",
      GIT_CONFIG_NOSYSTEM: "1",
      // Absent unless the fixture publishes the official marketplace.
      GIT_CONFIG_GLOBAL: path.join(home, "gitconfig"),
      GIT_SSL_CAINFO: "",
      GIT_ALLOW_PROTOCOL: "file",
      PATH: process.env.PATH,
    },
  });
  try {
    // Starting Pi under load can take longer than any browser operation.
    // Give startup its own deadline and keep the input deadlines independent.
    const readiness = await tui.waitUntilReady(120_000);
    assert.deepEqual(readiness, { isatty: true, ready: true });
    await tui.waitForQuiet(150, 5000);
    return await run({ tui, sandbox, readiness });
  } finally {
    await tui.stop();
  }
}

async function setupLayerFixture(command, sandbox, record, target) {
  const { layers } = record;
  if (layers.includes("local")) {
    await command("install " + target + " --local", "(skipped)", record.market, record.scope);
  }

  if (record.scope === "user") {
    // Other plugins can belong to just one of these files.
    for (const layer of layers) {
      const file = layer === "base" ? "claude-plugins.json" : "claude-plugins.local.json";
      const config = JSON.parse(await readFile(path.join(sandbox.agentDir, file), "utf8"));
      assert.deepEqual(config.plugins[record.name + "@" + record.market], {});
    }

    return;
  }

  const root = path.join(sandbox.cwd, ".pi");
  if (record.enabledLayers && !record.enabled) {
    await command("disable " + target + " --local", "(disabled)", record.market, record.scope);
  }

  const read = async (file) => JSON.parse(await readFile(path.join(root, file), "utf8"));
  await checkPluginLayers(root, read, record, sandbox.home);
  const state = await read("pi-claude-marketplace/state.json");
  const { app } = state.marketplaces.tools.plugins;
  assert.equal(app.version, "1.0.0");
  assert.equal(app.enabled, record.enabled);
  const folder = path.join(root, "pi-claude-marketplace");
  const skill = readFile(path.join(folder, "resources/skills/app-skill/SKILL.md"), "utf8");
  if (record.enabled) {
    assert.match(await skill, /name: app-skill/);
  } else {
    await assert.rejects(skill, { code: "ENOENT" });
  }

  const data = path.join(folder, "data/tools/app");
  await mkdir(data, { recursive: true });
  await writeFile(path.join(data, "notes.txt"), "Keep me", { flag: "wx" });
}

async function checkPluginLayers(root, read, { layers, enabledLayers }, home) {
  for (const layer of layers) {
    const base = layer === "base";
    const file = base ? "claude-plugins.json" : "claude-plugins.local.json";
    const enabled = enabledLayers?.[layer];
    const plugins = { "app@tools": enabled === undefined ? {} : { enabled } };
    if (enabledLayers) {
      plugins[base ? "later@tools" : "other@tools"] = { enabled: !base };
      await writeLayerPlugins(
        path.join(root, file),
        Object.entries(plugins).map(([key, entry]) => ({ key, entry })),
      );
    }

    const config = await read(file);
    assert.deepEqual(config.plugins, plugins);
    assert.deepEqual(config.marketplaces, {
      tools: { source: path.join(home, "marketplaces", "tools") },
    });
  }

  if (!layers.includes("local")) {
    await assert.rejects(read("claude-plugins.local.json"), { code: "ENOENT" });
  }
}

const repositoryOf = (home, name) => path.join(home, "repositories", name + ".git");

/** Moves a plugin into a bare repository and gives its source, which needs no network. */
async function publishRepository(folder, home, { name, pinned, components, fetchedSupport }) {
  const root = path.join(folder, "plugins", name);
  const bare = repositoryOf(home, name);
  if ((fetchedSupport?.components ?? components)?.length === 0) {
    await rm(path.join(root, "skills"), { recursive: true });
  }

  await runGit(root, home, "init");
  await runGit(root, home, "add", ".");
  await runGit(root, home, "commit", "--message", "Publish " + name);
  await rm(bare, { recursive: true, force: true });
  await runGit(root, home, "clone", "--bare", root, bare);
  await rm(root, { recursive: true });
  const sha = await runGit(bare, home, "rev-parse", "HEAD");
  return { source: "url", url: pathToFileURL(bare).href, ...(pinned && { sha }) };
}

/** Offers the git plugins of a marketplace from their repositories, without a version. */
async function publishRepositories(folder, home, offers) {
  const plugins = offers.filter(({ sourceType }) => sourceType === "git");
  if (!plugins.length) {
    return;
  }

  const file = path.join(folder, ".claude-plugin", "marketplace.json");
  const manifest = JSON.parse(await readFile(file, "utf8"));
  for (const plugin of plugins) {
    const entry = manifest.plugins.find((p) => p.name === plugin.name);
    entry.source = await publishRepository(folder, home, plugin);
    delete entry.version;
  }

  await writeFile(file, JSON.stringify(manifest));
}

/** Puts a repository of the official marketplace where git looks for the one on GitHub. */
async function publishOfficial(home, alias) {
  const name = officialName;
  const folder = repositoryOf(home, officialSource);
  await writeMarketplace(
    folder,
    name,
    [
      {
        name: "frontend-design",
        version: "1.0.0",
        description: "Design and implement interfaces.",
      },
    ],
    path.join(folder, ".claude-plugin", "marketplace.json"),
  );
  await runGit(folder, home, "init");
  await runGit(folder, home, "add", ".");
  await runGit(folder, home, "commit", "--message", "Publish " + name);
  const repositories = pathToFileURL(path.join(home, "repositories")).href + "/";
  await writeFile(
    path.join(home, "gitconfig"),
    `[url "${repositories}"]\n\tinsteadOf = https://github.com/\n` +
      (alias ? `[url "${pathToFileURL(folder).href}"]\n\tinsteadOf = ${alias}\n` : ""),
  );
}

async function publishComponents(folder, plugin) {
  const root = path.join(folder, "plugins", plugin.name);
  if (plugin.components?.some(({ kind }) => kind === "Commands")) {
    await mkdir(path.join(root, "commands"), { recursive: true });
    await writeFile(path.join(root, "commands", "check.md"), "Check the project.");
  }

  for (const agent of plugin.agents ?? []) {
    const description = agent === "helper" ? "Helps with the task." : "The " + agent + " agent.";
    const body = agent === "helper" ? "Help with the task." : description;
    const directory = path.join(root, "agents");
    await mkdir(directory, { recursive: true });
    await writeFile(
      path.join(directory, agent + ".md"),
      "---\nname: helper\ndescription: " + description + "\n---\n\n" + body + "\n",
    );
  }

  // The labels of the pin name the parts that Pi leaves out.
  const partOf = (prefix) =>
    plugin.components?.find(({ kind }) => kind.startsWith(prefix))?.kind.slice(prefix.length);
  const server = partOf("MCP server: ");
  if (server) {
    const mcpServers = { [server]: { type: "ws", url: "ws://127.0.0.1:9/" } };
    await writeFile(path.join(root, ".mcp.json"), JSON.stringify({ mcpServers }));
  }

  const events = (plugin.components ?? []).flatMap(
    ({ kind }) => /^Hook: (.+)$/u.exec(kind)?.[1] ?? [],
  );
  if (events.length) {
    await mkdir(path.join(root, "hooks"), { recursive: true });
    const entries = [{ hooks: [{ type: "command", command: "true" }] }];
    const hooks = Object.fromEntries(events.map((event) => [event, entries]));
    await writeFile(path.join(root, "hooks", "hooks.json"), JSON.stringify({ hooks }));
  }

  if (plugin.userConfig) {
    const file = path.join(root, ".claude-plugin", "plugin.json");
    const manifest = JSON.parse(await readFile(file, "utf8"));
    manifest.userConfig = Object.fromEntries(
      Object.entries(plugin.userConfig).map(([name, option]) => [
        name,
        {
          type: "string",
          title: name[0].toUpperCase() + name.slice(1),
          description: "The " + name + ".",
          ...option,
        },
      ]),
    );
    await writeFile(file, JSON.stringify(manifest));
  }

  if (plugin.reasons?.includes("malformed mcp")) {
    const file = path.join(root, ".claude-plugin", "plugin.json");
    const manifest = JSON.parse(await readFile(file, "utf8"));
    manifest.mcpServers = { broken: { type: "bogus" } };
    await writeFile(file, JSON.stringify(manifest));
  }

  if (plugin.reasons?.includes("source missing")) {
    await rm(root, { recursive: true });
  }

  if (plugin.partial && !server && !events.length && !plugin.userConfig) {
    await publishOutputStyle({ kind: "dir", root: folder }, plugin.name);
  }

  await describeOffer(folder, plugin);
}

/** Writes what only the catalog says of a plugin. */
async function describeOffer(folder, plugin) {
  const { defaultEnabled, displayName, remote } = plugin;
  const isElsewhere = remote && plugin.sourceType !== "git";
  if (defaultEnabled === false || displayName || isElsewhere) {
    const file = path.join(folder, ".claude-plugin", "marketplace.json");
    const manifest = JSON.parse(await readFile(file, "utf8"));
    Object.assign(
      manifest.plugins.find((p) => p.name === plugin.name),
      {
        defaultEnabled,
        displayName,
        // Browse shows this plugin without reading its repository.
        ...(isElsewhere && { source: { source: "github", repo: "example/" + plugin.name } }),
      },
    );
    await writeFile(file, JSON.stringify(manifest));
  }
}

async function publishMarketplace(folder, home, name, plugins) {
  // A repository publishes what a fetch finds in it.
  const published = plugins.map((plugin) => ({ ...plugin, ...plugin.fetchedSupport }));
  const manifest = path.join(folder, ".claude-plugin", "marketplace.json");
  await writeMarketplace(folder, name, published, manifest);
  for (const plugin of published) {
    await publishComponents(folder, plugin);
    if (plugin.components?.some((component) => component.kind === "MCP servers")) {
      const { stubMcpFileText } = await import("../features/lib/mcp-server-files.ts");
      const { mcpServers } = plugin;
      await writeFile(
        path.join(folder, "plugins", plugin.name, ".mcp.json"),
        mcpServers
          ? JSON.stringify({ mcpServers })
          : stubMcpFileText({ plugin: plugin.name, server: "stub" }),
      );
    }
  }

  if (name === "extras" && plugins.some((p) => p.name === "app")) {
    const base = path.join(folder, "plugins/app/skills");
    await rename(path.join(base, "app-skill"), path.join(base, "extras-skill"));
    await writeFile(
      path.join(base, "extras-skill/SKILL.md"),
      "---\nname: extras-skill\ndescription: A separate skill.\n---\nApp.\n",
    );
  }

  await publishRepositories(folder, home, plugins);
}

/** Publishes each marketplace again that offers a newer version of an installed plugin. */
async function publishUpdates(home, { plugins, installations }) {
  const moved = installations.filter((record) => record.updateAvailable);
  for (const name of new Set(moved.map(({ market }) => market))) {
    const folder = path.join(home, "marketplaces", name);
    const offers = plugins.filter(({ market }) => market === name);
    assert.ok(!offers.some((p) => p.sourceType === "git"), "a repository would move too");
    await rm(path.join(folder, "plugins"), { recursive: true });
    const current = offers.map((plugin) => currentOffer(plugin, installations));
    await publishMarketplace(folder, home, name, current);
  }
}

export async function publishNext(home, { markets }) {
  for (const market of markets.filter((m) => m.next)) {
    await publishMarketplace(
      path.join(home, "marketplaces", market.name),
      home,
      market.name,
      market.next,
    );
  }
}

async function setup({ tui, sandbox }, fixture) {
  async function command(line, result, market, scope, prompt) {
    const label = market + " [" + scope + "]";
    // On a second install Pi can repaint just the scope and reuse the status row.
    const acknowledged = (lines) =>
      lines.some((row) => row.includes(label)) && lines.some((row) => row.includes(result));
    assert.ok(!acknowledged(tui.screenLines()), "ambiguous prior fixture result: " + line);
    const mark = tui.markOutput();
    tui.sendLine("/claude:plugin " + line);
    if (prompt) {
      // D-PBT-17. Setup installs through an interactive terminal. Cancel
      // the required-option editor to leave the installation unconfigured.
      const title = "Configure " + prompt + "@" + label;
      await tui.waitForScreen(
        (lines, output) => hasTuiFrame(output, mark) && lines.some((row) => row.includes(title)),
        60_000,
        title,
      );
      tui.typeText("\x1b");
    }

    await tui.waitForScreen(
      (lines, output) => hasTuiFrame(output, mark) && acknowledged(lines),
      60_000,
      "fixture command " + line,
    );
    await tui.waitForQuiet(75, 5000);
    assert.ok(acknowledged(tui.screenLines()), "Missing " + result + " for " + line);
  }

  if (fixture.isOfficialPublished) {
    await publishOfficial(sandbox.home, fixture.alias);
  }

  for (const { name, plugins } of fixture.published ?? []) {
    await publishMarketplace(
      path.join(sandbox.home, "marketplaces", name),
      sandbox.home,
      name,
      plugins,
    );
  }

  if (fixture.duplicate) {
    await publishMarketplace(
      path.join(sandbox.home, "marketplaces/other/tools"),
      sandbox.home,
      "tools",
      [],
    );
  }

  const flags = (record) => " --scope " + record.scope + (record.local ? " --local" : "");
  await setupMarketplaces(fixture, command, sandbox, flags);
  await installFixtures(fixture.installations, command, sandbox, flags);
  await setupDeclarations(fixture, sandbox);
  for (const [key, autoapply] of Object.entries(fixture.autoapply ?? {})) {
    const [scope, local] = key.split(":");
    const root = scope === "user" ? sandbox.agentDir : path.join(sandbox.cwd, ".pi");
    const file = path.join(
      root,
      local === "true" ? "claude-plugins.local.json" : "claude-plugins.json",
    );
    await mkdir(root, { recursive: true });
    await writeFile(file, JSON.stringify({ autoapply }), { flag: "wx" });
  }

  for (const id of fixture.uninstalled ?? []) {
    const [name, market] = id.split("@");
    const { scope } = fixture.markets.find((m) => m.name === market);
    const target = id + " --scope " + scope;
    await command("install " + target, name + " v1.0.0 (installed)", market, scope);
    await command("uninstall " + target, name + " v1.0.0 (uninstalled)", market, scope);
  }

  await publishUpdates(sandbox?.home, fixture);
}

async function setupMarketplaces(fixture, command, sandbox, flags) {
  for (const market of fixture.markets) {
    const folder = path.join(sandbox.home, "marketplaces", market.name);
    const plugins = fixture.plugins.filter(
      (plugin) => plugin.market === market.name && (!plugin.scope || plugin.scope === market.scope),
    );
    const isOfficial = market.name === officialName;
    if (!isOfficial) {
      await publishMarketplace(folder, sandbox.home, market.name, plugins);
      if (market.allows) {
        await writeDependencyAllowance(
          path.join(folder, ".claude-plugin", "marketplace.json"),
          market.allows,
        );
      }
    }

    await command(
      "marketplace add " + (isOfficial ? officialSource : folder) + flags(market),
      "(added)",
      market.name,
      market.scope,
    );
    if (market.autoLayers) {
      await setupAutoupdate(command, folder, market, sandbox);
    }

    if (market.stored) {
      assert.equal(market.scope, "project");
      const root = path.join(sandbox.cwd, ".pi");
      const { kind, raw } = market.stored;
      const source = { kind, raw };
      await rewriteMarketplaceRecord(root, market.name, (record) => ({ ...record, source }));
      assert.deepEqual((await readMarketplaceRecord(root, market.name)).source, {
        kind: market.stored.kind,
        raw: market.stored.raw,
      });
    }
  }
}

async function setupDeclarations({ pending = [], plugins: offers = [] }, sandbox) {
  for (const { scope, local, plugins } of pending) {
    const root = scope === "user" ? sandbox.agentDir : path.join(sandbox.cwd, ".pi");
    const file = path.join(root, local ? "claude-plugins.local.json" : "claude-plugins.json");
    const source = path.join(sandbox.home, "marketplaces", "tools");
    await writeLayerMarketplaces(file, [{ name: "tools", entry: { source, autoupdate: false } }]);
    if (plugins) {
      await writeLayerPlugins(
        file,
        Object.entries(plugins).map(([name, enabled]) => ({
          key: name + "@tools",
          entry: { enabled },
        })),
      );
    }
  }

  for (const plugin of offers.filter((plugin) => plugin.savedMode)) {
    const config = path.join(sandbox.agentDir, "claude-plugins.json");
    const key = plugin.name + "@" + path.join(sandbox.home, "marketplaces", plugin.market);
    const pluginConfigs = {
      [key]: { marketplace: plugin.market, options: { mode: plugin.savedMode } },
    };
    await writeFile(config, JSON.stringify({ pluginConfigs }));
  }
}

/**
 * Gives Base its value, declares the marketplace in Local too, and gives Local its value. Pi
 * replaces its last status row, so no command here has the result of the one before it.
 */
async function setupAutoupdate(command, folder, { name, scope, layers, autoLayers }, sandbox) {
  const change = async (value, flags) => {
    if (value !== undefined) {
      const verb = value ? "autoupdate" : "noautoupdate";
      const result = value ? "<autoupdate>" : "<no autoupdate>";
      await command("marketplace " + verb + " " + name + flags, result, name, scope);
    }
  };

  const base = " --scope " + scope;
  await change(autoLayers.base, base);
  if (!layers) {
    return;
  }

  assert.deepEqual(layers, ["base", "local"]);
  if (autoLayers.base === undefined) {
    const root = scope === "user" ? sandbox.agentDir : path.join(sandbox.cwd, ".pi");
    await writeLayerMarketplaces(path.join(root, "claude-plugins.local.json"), [
      { name, entry: { source: folder, autoupdate: autoLayers.local } },
    ]);
    return;
  }

  await command("marketplace add " + folder + base + " --local", "(added)", name, scope);
  await change(autoLayers.local, base + " --local");
}

async function installFixtures(installations, command, sandbox, flags) {
  for (const record of installations) {
    // Only the root is explicit. Installing the dependency separately would
    // protect it from pruning and invalidate the removal check.
    if (record.autoInstalled) {
      continue;
    }

    const target = record.name + "@" + record.market + flags(record);
    const result = installations.some(
      (other) =>
        other !== record &&
        other.market === record.market &&
        other.scope === record.scope &&
        !other.autoInstalled,
    )
      ? record.name + " v1.0.0 (installed)"
      : "(installed)";
    await command(
      "install " + target,
      result,
      record.market,
      record.scope,
      record.prompt && record.name,
    );
    if (record.layers) {
      await setupLayerFixture(command, sandbox, record, target);
    }

    if (!record.enabled && !record.enabledLayers) {
      await command("disable " + target, "(disabled)", record.market, record.scope);
    }
  }
}

/** Names the folder that Pi clones a repository into, by the hash of its address without `.git`. */
function namesMirrors({ failure }, home) {
  if (!failure) {
    return {};
  }

  const folderOf = (_, name) => {
    const { href } = pathToFileURL(repositoryOf(home, name));
    return (
      "mirror-" +
      createHash("sha256")
        .update(href.replace(/\.git$/u, ""))
        .digest("hex")
        .slice(0, 12)
    );
  };

  const causes = failure.causes.map((cause) => cause.replace(/\{mirror of (\S+)\}/u, folderOf));
  return { failure: { ...failure, causes } };
}

export function withPair(source, fixture, options, run) {
  assert.equal(options.reference, undefined, "only the expected terminal may select the reference");
  return temporary(path.join(tmpdir(), "pi-actual-"), (actualRoot) =>
    temporary(path.join(source.root, "expected-"), async (root) => {
      // The source label is fixture data. Only production reads that directory.
      const home = path.join(actualRoot, "home");
      const marketRoot = path.join(home, "marketplaces");
      const plugins = fixture.plugins.map((plugin) => ({
        ...plugin,
        description: referenceDescription(plugin.description, options.columns),
      }));
      const markets = fixture.markets.map(({ stored, ...market }) =>
        stored ? { ...market, stored: { display: stored.display } } : market,
      );
      await writeFile(
        path.join(root, "fixture.json"),
        JSON.stringify({
          ...fixture,
          terminalComparison: true,
          plugins,
          markets,
          marketRoot,
          ...namesMirrors(fixture, home),
        }),
      );
      return terminal(root, { ...options, reference: "browser" }, (expected) =>
        terminal(
          actualRoot,
          { ...options, projectTrusted: fixture.projectTrusted },
          async (actual) => {
            assert.notEqual(expected.sandbox.home, actual.sandbox.home);
            await setup(actual, fixture);
            return run({ expected, actual });
          },
        ),
      );
    }),
  );
}

/**
 * Makes the operation of `failure` fail in Pi for real: another process holds the lock of
 * the scope, or the repositories are gone. The returned function takes that back. The folder
 * that a user mistyped fails without help, so `isMistyped` obstructs nothing.
 */
export async function obstruct({ home, cwd }, { isMistyped, lock, skill, repositories = [] }) {
  if (isMistyped) {
    return;
  }

  if (lock) {
    const scopeRoot = lock === "user" ? path.join(home, ".pi", "agent") : path.join(cwd, ".pi");
    const extensionRoot = path.join(scopeRoot, "pi-claude-marketplace");
    return holdStateLock(extensionRoot, path.join(extensionRoot, ".state-lock"));
  }

  if (skill) {
    // The new version of app brings a skill whose place holds a file of the user.
    const source = path.join(home, "marketplaces/tools/plugins/app/skills", skill);
    await mkdir(source);
    const text = `---\nname: ${skill}\ndescription: The ${skill} skill.\n---\n\nThe ${skill} skill.\n`;
    await writeFile(path.join(source, "SKILL.md"), text);
    const target = path.join(cwd, ".pi/pi-claude-marketplace/resources/skills", "app-" + skill);
    await writeFile(target, "User-owned skill notes.\n", { flag: "wx" });
    return async () => {
      assert.equal(await readFile(target, "utf8"), "User-owned skill notes.\n");
      await rm(target);
    };
  }

  assert.ok(repositories.length, "nothing makes the operation fail");
  const present = repositories.map((name) => repositoryOf(home, name));
  await Promise.all(present.map((folder) => rename(folder, folder + ".gone")));
  return () => Promise.all(present.map((folder) => rename(folder + ".gone", folder)));
}

async function probe(source, scenario, context) {
  const { id, fixture, events } = scenario;
  const options = { theme: "dark" };
  await withPair(source, fixture, options, async ({ expected, actual }) => {
    const production = actual.tui;
    const reference = expected.tui;
    const mark = production.markOutput();
    production.sendLine(events[0].open);
    reference.sendLine("/browser-prototype");
    const empty = fixture.markets.length === 0;
    await reference.waitForScreen(
      (lines) =>
        lines.some((line) =>
          empty
            ? line.includes("No marketplaces.")
            : line.includes("❯") && line.includes(fixture.plugins[0].name),
        ),
      10_000,
      "pinned Browse",
    );
    await production.waitForScreen(
      () => production.markOutput() > mark,
      10_000,
      "production command",
    );
    await production.waitForQuiet(200, 5000);
    if (empty) {
      assert.match(production.screenLines().join("\n"), /marketplace/i);
    } else {
      assert.match(production.screenLines().join("\n"), /inspection-tools/);
      reference.typeText(events[2].text);
      await reference.waitForScreen(
        (lines) => lines.some((line) => line.includes("❯") && line.includes("lint")),
        5000,
        "lint selected",
      );
    }

    assert.ok(reference.bridgePid && production.bridgePid);
    assert.notEqual(reference.bridgePid, production.bridgePid);
    const identity = ({ sandbox, readiness, tui }, entry) => ({
      ...sandbox,
      ...readiness,
      entry,
      bridgePid: tui.bridgePid,
    });
    context.diagnostic(
      JSON.stringify({
        id,
        pin,
        expected: identity(expected, fileURLToPath(import.meta.url)),
        actual: identity(actual, piArguments("tui").at(-1)),
      }),
    );
  });
}

if (import.meta.main && process.argv[2] === "--probe") {
  test("fixture setup waits for the new command result after a redraw", async () => {
    let output = "tools [project]\napp (installed)";
    const tui = {
      markOutput: () => output.length,

      sendLine: () => {
        output += "\x1b[?2026hinput\x1b[?2026l";
      },
      screenLines: () =>
        output.includes("[user]") ? ["tools [user]", "app (installed)"] : [output],
      waitForQuiet: async () => undefined,
      waitForScreen: async (ready) => {
        assert.equal(
          ready([output], output),
          false,
          "a previous installation cannot acknowledge this one",
        );
        output += "\x1b[?2026htools [user]\x1b[?2026l";
        assert.ok(
          ready(["tools [user]", "app (installed)"], output),
          "only the scope needed repainting",
        );
      },
    };
    await setup(
      { tui },
      {
        markets: [],
        installations: [{ name: "app", market: "tools", scope: "user", enabled: true }],
      },
    );
  });
  test("the reference terminal loads only the browser wrapper", () => {
    const reference = { reference: "browser" };
    const args = piArguments("tui", [], reference);
    assert.deepEqual(args.slice(args.indexOf("--extension")), [
      "--extension",
      fileURLToPath(import.meta.url),
    ]);
    assert.ok(args.includes("--offline"));
    for (const mode of ["tui", "rpc", "json"]) {
      assert.equal(
        piArguments(mode).at(-1),
        path.resolve(import.meta.dirname, "../extensions/pi-claude-marketplace/index.ts"),
      );
    }

    assert.throws(() => piArguments("rpc", [], reference), /reference/i);
    assert.throws(() => piArguments("json", [], reference), /reference/i);
    assert.throws(() => piArguments("tui", ["extra"], reference), /reference/i);
    assert.throws(() => piArguments("tui", [], { reference: "/tmp/arbitrary" }), /reference/i);
  });

  test("empty and local fixtures open in independent Pi terminals", async (context) => {
    await withReference(async (source) => {
      await assert.rejects(verifyTree(source.root), { code: "ENOENT" });
      for (const id of ["E1", "I1"]) {
        const scenario = cases.find((item) => item.id === id);
        assert.ok(scenario, `Missing fixture ${id}`);
        await probe(source, scenario, context);
      }
    });
  });
}
