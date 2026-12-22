/** @fileoverview Browser commands, keyboard input and visible rows in a real Pi terminal. */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";

import { Given, Then, When } from "@cucumber/cucumber";

import { savedFiles, typedInstallation } from "../../lib/browser-install.ts";
import { readMarketplaceRecord, rewriteMarketplaceRecord } from "../../lib/installation-record.ts";
import { writeMarketplace } from "../../lib/path-marketplace.ts";
import {
  confirmAndRefresh,
  finishRefresh,
  inspectionObserver,
} from "../../lib/picker-inspection.ts";
import {
  holdPickerRead,
  waitForInspectionCompletion,
  waitForPickerSettlement,
  traceTime,
  pickerMarkers,
  type PickerMarker,
  pressPickerKey,
  removalChoice,
  type RemovalCue,
  sendIgnoredInput,
  checkPickerClosed,
  confirmPickerTwice,
  projectLockAttempts,
  currentPickerScreen,
  openPicker,
} from "../../lib/plugin-picker.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

interface DeclarationConfig {
  readonly schemaVersion: number;
  readonly marketplaces: Record<string, { source: string }>;
  readonly plugins: Record<string, object>;
}

interface PickerWorld extends ScenarioWorld {
  removalCue?: RemovalCue;
  declaration?: { file: string; config: DeclarationConfig };
  resultStart?: string[];
  server?: boolean;
  checkInstall?: () => Promise<void>;
  saved?: Awaited<ReturnType<typeof savedFiles>>;
  installedSkill?: string;
  releaseRead?: () => Promise<void>;
  refreshDirectory?: string;
  readInspections?: () => Promise<string>;
  repair?: () => Promise<void>;
  previousInvocationId?: string;
  confirmation?: Awaited<ReturnType<typeof confirmPickerTwice>>;
}

function browseInvocation(world: ScenarioWorld): string {
  const { origin, schemaVersion } = world.lastResult();
  assert.equal(schemaVersion, 1);
  assert.equal(origin.kind, "command");
  const { invocationId } = origin;
  assert.match(invocationId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/u);
  assert.deepStrictEqual(origin, { kind: "command", commandId: "plugin browse", invocationId });
  return invocationId;
}

async function openPickerInTerminal(
  world: ScenarioWorld,
  command: string,
  columns?: number,
): Promise<void> {
  const existing = world.startedTuiSession();
  if (!existing) {
    // Pi's theme needs terminal capabilities to emit inverse video for focus.
    world.setTuiVariable("TERM", "xterm-256color");
  }

  const tui = existing ?? (await world.startTuiSession("none", columns));
  if (existing !== undefined && columns !== undefined) {
    const snapshot = await tui.snapshot();
    await tui.resize(columns, snapshot.rows, { waitForRedraw: true });
  }

  await openPicker(tui, expandTokens(command, world.tokens));
}

async function storeSource(root: string, name: string, kind: string, raw: string) {
  const source = { kind, raw };
  await rewriteMarketplaceRecord(root, name, (record) => ({ ...record, source }));
  assert.deepStrictEqual((await readMarketplaceRecord(root, name)).source, source);
}

Given(
  "the marketplace {string} has the stored {word} source {string} in the {word} scope",
  async function (this: ScenarioWorld, name: string, kind: string, raw: string, scope: string) {
    await storeSource(this.scopeRoot(scope), name, kind, raw);
  },
);

Given(
  "the marketplace {string} has the stored project source {string}",
  async function (this: ScenarioWorld, name: string, raw: string) {
    const root = this.scopeRoot("project");
    const kind = raw.includes(".json?") && !raw.includes("#") ? "hosted" : "url";
    await storeSource(root, name, kind, raw);
  },
);

When(
  "the stored project source token of {string} changes from {string} to {string}",
  async function (this: PickerWorld, name: string, before: string, after: string) {
    assert.ok(this.saved);
    const root = this.scopeRoot("project");
    const prefix = "https://example.test/m?token=";
    const source = { kind: "url", raw: prefix + after };
    await rewriteMarketplaceRecord(root, name, (record) => {
      assert.deepStrictEqual(record.source, { kind: "url", raw: prefix + before });
      return { ...record, source };
    });
    const file = "pi-claude-marketplace/state.json";
    const original = this.saved.project.get(file);
    assert.ok(original);
    assert.equal(original.split(prefix + before).length, 2);
    this.saved.project.set(file, original.replace(prefix + before, prefix + after));
    assert.deepStrictEqual(await savedFiles((await this.oneShotPiLaunch()).sandbox), this.saved);
  },
);

Given(
  "the marketplace {string} gives its app skill a distinct directory",
  async function (this: ScenarioWorld, name: string) {
    const root = path.join(this.requirePublished(name).root, "plugins", "app", "skills");
    await rename(path.join(root, "app-skill"), path.join(root, "extras-skill"));
  },
);

Given(
  "the separate source {string} offers app version {string} with a command",
  async function (this: ScenarioWorld, directory: string, version: string) {
    assert.equal(path.basename(directory), directory);
    const root = path.join(this.marketplacesRoot, directory);
    const commands = path.join(root, "plugins", "app", "commands");
    await writeMarketplace(
      root,
      "tools",
      [{ name: "app", version, description: "Project app." }],
      path.join(root, ".claude-plugin", "marketplace.json"),
    );
    await mkdir(commands, { recursive: true });
    await writeFile(path.join(commands, "check.md"), "Check the project.");
  },
);

When(
  "the {word} file {string} becomes unreadable",
  async function (this: PickerWorld, scope: string, file: string) {
    assert.ok(["claude-plugins.json", "claude-plugins.local.json"].includes(file));
    const target = path.join(this.scopeRoot(scope), file);
    const previous = existsSync(target) ? await readFile(target) : undefined;
    this.repair = () => (previous ? writeFile(target, previous) : rm(target));
    await writeFile(target, "{");
  },
);

When("the user repairs the unreadable configuration", async function (this: PickerWorld) {
  assert.ok(this.repair);
  await this.repair();
});

Given("the staged project app skill is remembered", async function (this: PickerWorld) {
  this.installedSkill = await readFile(
    path.join(
      this.scopeRoot("project"),
      "pi-claude-marketplace/resources/skills/app-skill/SKILL.md",
    ),
    "utf8",
  );
  assert.match(this.installedSkill, /name: app-skill/u);
});

const fileTrace =
  "--trace-event-categories=node.fs.async --trace-event-file-pattern=picker-trace.json";

async function recordInspections(this: PickerWorld): Promise<string> {
  const directory = await mkdtemp(path.join(this.tokens.projectDir, "picker-"));
  this.onRelease(async () => {
    await rm(directory, { recursive: true, force: true });
    assert.equal(existsSync(directory), false);
  });
  const marker = path.join(directory, "order");
  await writeFile(marker, "");
  this.readInspections = () => readFile(marker, "utf8");
  return directory;
}

Given("the terminal records when plugin inspections finish", async function (this: PickerWorld) {
  this.setTuiVariable("NODE_OPTIONS", inspectionObserver(await recordInspections.call(this)));
});

Given("the terminal has inverse styling disabled", function (this: PickerWorld) {
  this.removalCue = "marker";
  this.setTuiVariable("FORCE_COLOR", "0");
});

Given("pi traces plugin picker file operations", function (this: ScenarioWorld) {
  this.setTuiVariable("NODE_OPTIONS", fileTrace);
});

Given(
  "the terminal delays the marketplace refresh after installation",
  async function (this: PickerWorld) {
    this.refreshDirectory = await recordInspections.call(this);
    this.setTuiVariable(
      "NODE_OPTIONS",
      inspectionObserver(this.refreshDirectory) + " " + fileTrace,
    );
  },
);

async function installDuringRefresh(this: PickerWorld, down: boolean): Promise<void> {
  assert.ok(this.readInspections && this.refreshDirectory);
  this.confirmation = { start: traceTime(), end: Infinity };
  const tui = this.requireTuiSession();
  this.releaseRead = await confirmAndRefresh(
    tui,
    this.refreshDirectory,
    this.tokens.home,
    this.readInspections,
  );
  this.onRelease(async () => this.releaseRead?.());
  const release = this.releaseRead;
  const order = await finishRefresh(
    tui,
    this.readInspections,
    async () => {
      delete this.releaseRead;
      await release();
    },
    down,
  );
  this.attach(JSON.stringify({ order, frame: tui.screenLines() }), "application/json");
}

When(
  "the user confirms the installation and waits for the marketplace refresh",
  async function (this: PickerWorld) {
    await installDuringRefresh.call(this, false);
  },
);

When(
  'the user confirms the installation and presses "Down" during the marketplace refresh',
  async function (this: PickerWorld) {
    await installDuringRefresh.call(this, true);
  },
);

When(
  "the user opens the plugin picker with {string} in pi's terminal",
  async function (this: ScenarioWorld, command: string): Promise<void> {
    await openPickerInTerminal(this, command);
  },
);

When(
  "the user opens the plugin picker with {string} in pi's terminal, {int} columns wide",
  async function (this: ScenarioWorld, command: string, columns: number): Promise<void> {
    await openPickerInTerminal(this, command, columns);
  },
);

When("the user starts tracing the confirmation", function (this: PickerWorld) {
  this.confirmation = { start: traceTime(), end: Infinity };
});

When(
  "the user presses {string} in the plugin browser",
  async function (this: PickerWorld, keys: string) {
    for (const key of keys.split(" ")) {
      // Each key acts on the frame left by its predecessor.

      await pressPickerKey(this.requireTuiSession(), key, this.removalCue);
    }
  },
);

Then(
  "the removal question shows these rows above the choices:",
  function (this: ScenarioWorld, expected: string) {
    assert.deepStrictEqual(
      currentPickerScreen(this.requireTuiSession()).slice(0, -1),
      expected.split("\n"),
    );
  },
);

Then("the removal question marks {string}", async function (this: PickerWorld, label: string) {
  assert.equal(this.removalCue, "marker");
  const frame = await this.requireTuiSession().snapshot();
  assert.equal(await removalChoice(frame.events, this.removalCue), label);
});

Then(
  "the removal question highlights {string}",
  async function (this: ScenarioWorld, label: string) {
    const frame = await this.requireTuiSession().snapshot();
    assert.equal(await removalChoice(frame.events), label);
  },
);

When(
  "the user confirms {string} twice in one burst in the plugin picker",
  async function (this: PickerWorld, label: string) {
    this.confirmation = await confirmPickerTwice(
      this.requireTuiSession(),
      label,
      path.join(this.scopeRoot("project"), "claude-plugins.json"),
    );
  },
);

When(
  "the user runs {string} in the same terminal after closing the plugin picker",
  async function (this: ScenarioWorld, command: string) {
    const tui = this.requireTuiSession();
    checkPickerClosed(tui);
    const mark = tui.markOutput();
    tui.sendLine(expandTokens(command, this.tokens));
    await tui.waitForTextAfter("Plugin list", mark, 20_000);
  },
);

When("the user notes the browse invocation id", function (this: PickerWorld) {
  this.previousInvocationId = browseInvocation(this);
});

When("the user quits pi after browsing", async function (this: ScenarioWorld) {
  await this.requireTuiSession().stop();
});

Then(
  "the plugin picker attempts to lock the project scope {int} time(s) during confirmation",
  async function (this: PickerWorld, expected: number) {
    assert.ok(this.confirmation);
    assert.equal(await projectLockAttempts(this.tokens.projectDir, this.confirmation), expected);
  },
);

Then(
  "the plugin picker terminal is {int} columns by {int} rows",
  async function (this: ScenarioWorld, columns: number, rows: number): Promise<void> {
    const snapshot = await this.requireTuiSession().snapshot();
    assert.deepStrictEqual({ columns: snapshot.columns, rows: snapshot.rows }, { columns, rows });
  },
);

Then("the plugin browser shows these rows:", function (this: ScenarioWorld, expected: string) {
  const tui = this.requireTuiSession();
  assert.deepStrictEqual(
    currentPickerScreen(tui).map((line) => projectTokens("", line, this.tokens)),
    expected.replaceAll("\\u2013", "\u2013").split("\n"),
  );
});

Then("the result identifies the browse invocation", function (this: ScenarioWorld) {
  browseInvocation(this);
});

Then("the result identifies a new browse invocation", function (this: PickerWorld) {
  assert.ok(this.previousInvocationId);
  assert.notEqual(browseInvocation(this), this.previousInvocationId);
});

Then(
  "pi's {word} mode reports this browse argument rejection:",
  function (this: ScenarioWorld, mode: string, message: string) {
    if (mode === "print") {
      assert.equal(message, "");
      assert.deepStrictEqual(this.printModeRun, { exitCode: 0, stdout: "", stderr: "" });
      return;
    }

    assert.equal(mode, "json");
    const invocationId = browseInvocation(this);
    assert.deepStrictEqual(this.lastResult(), {
      schemaVersion: 1,
      origin: { kind: "command", commandId: "plugin browse", invocationId },
      kind: "usage-error",
      severity: "error",
      needsReload: false,
      message,
      usage: "Usage: /claude:plugin browse",
    });
    this.markResultsCompared();
  },
);

Then("the plugin picker is closed without a duplicate notice", function (this: ScenarioWorld) {
  checkPickerClosed(this.requireTuiSession());
});

When("the user presses enter on the read-only info page", async function (this: ScenarioWorld) {
  await sendIgnoredInput(this.requireTuiSession(), "\r");
});

When("the terminal sends enter and up to the hidden form", async function (this: ScenarioWorld) {
  await sendIgnoredInput(this.requireTuiSession(), "\r\x1b[A");
});

When(
  "the terminal sends an enter release and a secondary mouse button report",
  async function (this: ScenarioWorld) {
    const tui = this.requireTuiSession();
    await sendIgnoredInput(tui, "\x1b[13;1:3u");
    await sendIgnoredInput(tui, "\x1b[<2;4;8M");
  },
);

Then(
  "the browser shows the resize message for {int} columns and {int} rows",
  function (this: ScenarioWorld, columns: number, rows: number) {
    const tui = this.requireTuiSession();
    assert.deepStrictEqual(
      tui
        .screenLines()
        .slice(0, 4)
        .map((line) => line.trim()),
      [
        "",
        "Plugin browser",
        "Resize to at least 60 columns × 20 rows.",
        "Current: " + String(columns) + " × " + String(rows) + ". Escape closes.",
      ],
    );
  },
);

Then(
  "the plugin browser quotes {string} in these rows:",
  async function (this: ScenarioWorld, marker: string, expected: string) {
    const tui = this.requireTuiSession();
    const rows = expected.replaceAll("\\n", "\n").replaceAll("\\u034f", "\u034f").split("\n");
    const detail = rows[0] === "‹ app";
    const index = rows.findIndex((line) => line.startsWith("│ "));
    const quoted = rows[index];
    assert.ok(quoted && index >= 4);
    assert.equal(quoted.slice(2).replace(/^\u034f/u, ""), marker);
    const { manifestPath } = this.requirePublished("tools");
    const { plugins } = JSON.parse(await readFile(manifestPath, "utf8")) as {
      plugins: { description: string }[];
    };
    assert.deepStrictEqual(
      plugins.map((p) => p.description),
      [[...rows.slice(4, index), quoted.slice(2)].join("       ")],
    );

    await waitForPickerSettlement(tui);
    const { events, lines } = await tui.snapshot();
    const row = 4 + index + Number(detail);
    const column = detail ? 3 : 5;
    const markers: PickerMarker[] = [
      { row, column, glyph: "│" },
      { row, column: column + 2, glyph: marker.charAt(0) },
    ];
    if (rows[0] !== "‹ Info") {
      const focus = rows.indexOf("❯ Install");
      assert.ok(focus > index);
      markers.push({ row: focus + (detail ? 7 : 6), column: 3, glyph: "❯" });
    }

    assert.deepStrictEqual(await pickerMarkers(events), markers);
    assert.equal(lines[row - 1]?.trimEnd(), " ".repeat(column - 1) + quoted);
    assert.deepStrictEqual(currentPickerScreen(tui), rows);
  },
);

Then("the terminal has exposed no source credentials", async function (this: ScenarioWorld) {
  const { events, lines } = await this.requireTuiSession().snapshot();
  const output = events.flatMap((event) => (event.kind === "output" ? [event.text] : [])).join("");
  const plain = stripVTControlCharacters(output);
  const joined = lines.join("");
  for (const text of [
    output,
    plain,
    joined,
    ...[plain, joined].map((s) => s.replace(/[\s↑↓│┃]/gu, "")),
  ]) {
    // The macOS editor footer includes the sandbox path under /private/var/.
    const exposed = text.match(
      /alice|demo|(?<!\/)private|private(?!\/var\/)|replacement|DEMO42|HIDDEN71|PRIVATE8/gu,
    );
    assert.deepStrictEqual(exposed ?? [], [], "source credentials in terminal output");
  }
});

Then(
  "the catalog controls are absent from the terminal output",
  async function (this: ScenarioWorld) {
    const { events, lines } = await this.requireTuiSession().snapshot();
    assert.equal(lines.filter((line) => line.startsWith("  ❯ ")).length, 1);
    assert.ok(lines.every((line) => !line.startsWith("  ✓ ")));
    const bytes = events.flatMap((event) => (event.kind === "output" ? [event.text] : [])).join("");
    assert.ok(bytes.includes("CAT"));
    for (const token of [
      "\x1b[38;5;123mALOG",
      "\x1b]0;c5-title",
      "Installed\u009b",
      "\u202e",
      "\u2028",
      "\u2029",
      "title\r\n",
      "Install\t✓",
    ]) {
      assert.equal(bytes.includes(token), false, "catalog control " + JSON.stringify(token));
    }
  },
);

Then(
  "the browser shows its {word} header and the {string} description",
  async function (this: ScenarioWorld, layout: string, description: string) {
    const tui = this.requireTuiSession();
    const { columns, lines } = await tui.snapshot();
    const compact = layout === "compact";
    assert.equal(columns, compact ? 79 : 80);
    assert.equal(
      lines[1]?.trim(),
      compact
        ? "Plugins  ‹ Browse 1/3 ›" + " ".repeat(45) + "⡇⠶⢿⡾⢷⡿⠉⢸"
        : "Plugins  Browse  Installed  Marketplaces",
    );
    assert.deepStrictEqual(currentPickerScreen(tui), [
      compact ? "❯ ○ app  @tools  [project]" : "❯ ○ app (available)  @tools  [project]",
      ...(description === "empty" ? [] : [description]),
      "1\u20131 of 1",
    ]);
  },
);

Then(
  "the browser saves the stub server for the active mcp implementation",
  async function (this: ScenarioWorld) {
    const file = path.join(this.scopeRoot("user"), "mcp-adapter.json");
    assert.equal(existsSync(file), true, "The installed MCP server is missing");
    assert.match(await readFile(file, "utf8"), /plugin_app_stub/u);
  },
);

Given(
  "the browser terminal uses the active mcp implementation",
  async function (this: PickerWorld) {
    this.server = true;
    await this.prepareBrowserTerminal(true);
  },
);

Given("the browser terminal loads the plugin registry probe", async function (this: ScenarioWorld) {
  await this.prepareBrowserTerminal(false);
});

When(
  "the user installs {string} version {string} in the {word} scope in {string} in a separate home",
  { timeout: 90000 },
  async function (this: PickerWorld, id: string, version: string, scope: string, file: string) {
    this.checkInstall = await typedInstallation(
      this,
      id,
      scope,
      file,
      version,
      this.server === true,
      true,
    );
  },
);

When(
  "the user installs {string} version {string} in the {word} scope in {string} in a separate home expecting a disabled install",
  { timeout: 90000 },
  async function (this: PickerWorld, id: string, version: string, scope: string, file: string) {
    this.checkInstall = await typedInstallation(this, id, scope, file, version, false, false);
  },
);

Then(
  "the browser and typed installations match before and after reload",
  { timeout: 60000 },
  async function (this: PickerWorld) {
    assert.ok(this.checkInstall);
    if (this.confirmation) {
      this.confirmation = { ...this.confirmation, end: traceTime() };
    }

    await this.checkInstall();
  },
);

Given(
  "both scopes' declarations and staged files are remembered",
  async function (this: PickerWorld) {
    this.saved = await savedFiles((await this.oneShotPiLaunch()).sandbox);
  },
);

Then(
  "both scopes' declarations and staged files are unchanged",
  async function (this: PickerWorld) {
    assert.ok(this.saved);
    assert.deepStrictEqual(await savedFiles((await this.oneShotPiLaunch()).sandbox), this.saved);
  },
);

Then(
  'only the project installation of "app@tools" and its base declaration and skill are removed',
  async function (this: PickerWorld) {
    assert.ok(this.saved);
    const actual = await savedFiles((await this.oneShotPiLaunch()).sandbox);
    const expected = structuredClone(this.saved);
    const base = "claude-plugins.json";
    const state = "pi-claude-marketplace/state.json";
    const original = expected.project.get(base);
    const record = expected.project.get(state);
    assert.ok(original && record);
    const config = JSON.parse(original) as DeclarationConfig;
    const installed = JSON.parse(record) as {
      marketplaces: { tools: { plugins: Record<string, unknown> } };
    };
    assert.ok(Object.hasOwn(config.plugins, "app@tools"));
    assert.ok(Object.hasOwn(installed.marketplaces.tools.plugins, "app"));
    assert.ok(Reflect.deleteProperty(config.plugins, "app@tools"));
    assert.ok(Reflect.deleteProperty(installed.marketplaces.tools.plugins, "app"));
    expected.project.set(base, JSON.stringify(config, null, 2) + "\n");
    expected.project.set(state, JSON.stringify(installed, null, 2) + "\n");
    assert.ok(expected.project.delete("pi-claude-marketplace/resources/skills/app-skill/SKILL.md"));
    assert.deepStrictEqual(actual, expected);
  },
);

Then(
  "only the project {string} declaration of {string} changes to {word}",
  async function (this: PickerWorld, layer: string, id: string, change: string) {
    assert.ok(this.confirmation);
    this.confirmation = { start: this.confirmation.start, end: traceTime() };
    assert.ok(this.saved);
    assert.ok(layer === "Base" || layer === "Local");
    assert.ok(change === "true" || change === "false" || change === "removed");
    const { sandbox } = await this.oneShotPiLaunch();
    const actual = await savedFiles(sandbox);
    const expected = structuredClone(this.saved);
    const file = layer === "Base" ? "claude-plugins.json" : "claude-plugins.local.json";
    const original = expected.project.get(file);
    const written = actual.project.get(file);
    assert.ok(original && written);
    const config = JSON.parse(original) as { plugins: Record<string, object> };
    assert.ok(Object.hasOwn(config.plugins, id));
    if (change === "removed") {
      assert.ok(Reflect.deleteProperty(config.plugins, id));
    } else {
      config.plugins[id] = { enabled: change === "true" };
      // The installation record is checked separately, including the effective value.
      for (const files of [actual.project, expected.project]) {
        assert.ok(files.delete("pi-claude-marketplace/state.json"));
      }

      const skill = "pi-claude-marketplace/resources/skills/app-skill/SKILL.md";
      if (change === "true") {
        assert.ok(!expected.project.has(skill));
        assert.ok(this.installedSkill);
        expected.project.set(skill, this.installedSkill);
      } else {
        assert.ok(expected.project.delete(skill));
      }
    }

    assert.deepStrictEqual(JSON.parse(written), config);
    actual.project.delete(file);
    expected.project.delete(file);
    assert.deepStrictEqual(actual, expected);
  },
);

Then(
  "the browser reports {string} and {string} {word} reload",
  function (this: PickerWorld, result: string, detail: string, mode: string) {
    const tui = this.requireTuiSession();
    const lines = currentPickerScreen(tui);
    const text = lines.join(" ");
    assert.equal(text.split(result).length, 2, text);
    assert.ok(text.includes(detail), text);
    assert.equal(text.includes("Run /reload after closing."), mode === "with", text);
    if (mode === "without") {
      assert.doesNotMatch(text, /✓ Installed|✓ Disabled/u);
    }
  },
);

When("the user reads to the end of the installation result", async function (this: PickerWorld) {
  const tui = this.requireTuiSession();
  this.resultStart = currentPickerScreen(tui);
  await pressPickerKey(tui, "End");
});

function resultPage(rows: string[]) {
  assert.equal(rows[0], "‹ Result");
  const range = /^(\d+)\u2013(\d+) of (\d+) {3}Run \/reload after closing\.$/u.exec(
    rows.at(-1) ?? "",
  );
  assert.ok(range, rows.join("\n"));
  const lines = rows.slice(1, -1).map((line) => line.replace(/\s+[↑↓│┃]$/u, ""));
  const first = Number(range[1]);
  const last = Number(range[2]);
  assert.equal(lines.length, last - first + 1);
  return { lines, first, last, total: Number(range[3]) };
}

Then(
  "the last warning about {string} completes this installation result:",
  function (this: PickerWorld, warning: string, expected: string) {
    assert.ok(this.resultStart);
    const start = resultPage(this.resultStart);
    const end = resultPage(currentPickerScreen(this.requireTuiSession()));
    assert.equal(start.first, 1);
    assert.equal(start.total, end.total);
    assert.equal(end.last, end.total);
    assert.ok(end.first > 1 && end.first <= start.lines.length);
    const prefix = start.lines.slice(0, end.first - 1);
    assert.deepStrictEqual(
      start.lines.slice(prefix.length),
      end.lines.slice(0, start.lines.length - prefix.length),
    );
    assert.ok(end.lines.at(-1)?.includes(warning), end.lines.join("\n"));
    assert.equal([...prefix, ...end.lines].join(" "), expected.replaceAll("\n", " "));
  },
);

Then(
  "the staged project skill of {string} is unchanged",
  async function (this: PickerWorld, name: string) {
    const key = "pi-claude-marketplace/resources/skills/" + name + "-skill/SKILL.md";
    const original = this.saved?.project.get(key);
    assert.ok(original);
    assert.equal(
      (await savedFiles((await this.oneShotPiLaunch()).sandbox)).project.get(key),
      original,
    );
  },
);

When("the user reloads the closed browser's terminal", async function (this: PickerWorld) {
  const tui = this.requireTuiSession();
  checkPickerClosed(tui);
  await tui.reload();
});

When(
  "the user confirms while the {word} read is pending",
  async function (this: PickerWorld, kind: string) {
    const root = this.requirePublished("tools").root;
    const cfg = path.join(this.scopeRoot("project"), "claude-plugins.json");
    const companion = path.join(this.scopeRoot("project"), "mcp-adapter.json");
    if (kind === "companion") {
      await writeFile(companion, "{}");
    }

    const catalog = path.join(root, ".claude-plugin", "marketplace.json");
    const reads = new Map([
      ["catalog", catalog],
      ["configuration", cfg],
      ["companion", companion],
    ]);
    const file = reads.get(kind);
    assert.ok(file);
    if (kind === "companion") {
      this.confirmation = { start: traceTime(), end: Infinity };
    }

    const release = await holdPickerRead(
      this.requireTuiSession(),
      file,
      "\r",
      kind === "configuration",
    );
    this.releaseRead = release;
    this.onRelease(async () => this.releaseRead?.());
    if (this.readInspections) {
      assert.equal(await this.readInspections(), "start 1\n", "expected only the held inspection");
    }

    if (kind === "companion") {
      assert.ok(
        existsSync(path.join(this.scopeRoot("project"), "pi-claude-marketplace", ".state-lock")),
        "the installer owns the project lock",
      );
    }
  },
);

When(
  'the first inspection finishes after the second and the user presses "End Enter"',
  async function (this: PickerWorld) {
    const tui = this.requireTuiSession();
    const read = this.readInspections;
    const release = this.releaseRead;
    assert.ok(read && release);
    const order = await waitForInspectionCompletion(tui, read, async () => {
      delete this.releaseRead;
      await release();
    });
    this.attach(
      JSON.stringify({ order, keys: ["End", "Enter"], frame: tui.screenLines() }),
      "application/json",
    );
  },
);

When("the pending browser read finishes", async function (this: PickerWorld) {
  const release = this.releaseRead;
  assert.ok(release);
  delete this.releaseRead;
  await release();
  await waitForPickerSettlement(this.requireTuiSession());
});

When(
  "the user records both scopes before adding the declaration to {string}",
  async function (this: PickerWorld, file: string) {
    assert.ok(this.releaseRead);
    const base = "claude-plugins.json";
    const local = "claude-plugins.local.json";
    assert.ok(file === base || file === local);
    const { sandbox } = await this.oneShotPiLaunch();
    this.saved = await savedFiles(sandbox);
    const tools = { source: this.requirePublished("tools").root };
    const other = this.saved.project.get(file === local ? base : local);
    assert.ok(other);
    assert.deepStrictEqual(JSON.parse(other), {
      schemaVersion: 1,
      marketplaces: { tools },
      plugins: { "app@tools": {} },
    });

    const original = this.saved.project.get(file);
    const target: DeclarationConfig =
      original === undefined
        ? { schemaVersion: 1, marketplaces: {}, plugins: {} }
        : (JSON.parse(original) as DeclarationConfig);
    assert.equal(target.schemaVersion, 1);
    assert.ok(!Object.hasOwn(target.plugins, "app@tools"));
    if (file === base) {
      assert.ok(original);
    }

    if (original !== undefined) {
      assert.equal(target.marketplaces.tools?.source, tools.source);
      assert.deepStrictEqual(target.plugins["later@tools"], { enabled: false });
    }

    this.declaration = {
      file,
      config: {
        ...target,
        marketplaces: { tools, ...target.marketplaces },
        plugins: { ...target.plugins, "app@tools": {} },
      },
    };
  },
);

Then(
  'only "app@tools" and its source are added as needed to {string} with the installation unchanged',
  async function (this: PickerWorld, file: string) {
    assert.ok(this.saved && this.declaration);
    assert.equal(file, this.declaration.file);
    const after = await savedFiles((await this.oneShotPiLaunch()).sandbox);
    const written = after.project.get(file);
    assert.ok(written);
    assert.deepStrictEqual(JSON.parse(written), this.declaration.config);

    const project = new Map(this.saved.project);
    project.set(file, written);
    assert.deepStrictEqual(after, { user: this.saved.user, project });
  },
);
