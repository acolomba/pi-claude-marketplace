/** @fileoverview Replays the local marketplace and browser journeys with visual artifacts. */

import assert from "node:assert/strict";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  pressPickerKey,
  checkPickerClosed,
  currentPickerScreen,
  openPicker,
  pickerControls,
  searchField,
} from "../features/lib/plugin-picker.ts";
import { captureTui } from "../features/lib/tui-capture.ts";
import { startTuiFixture } from "../features/lib/tui-fixture.ts";
import { readTextIfPresent } from "../features/lib/turn-records.ts";

const artifacts = path.resolve(process.argv[2] ?? "tmp/tui-verification");

async function scopeFiles(root) {
  return Promise.all(
    ["claude-plugins.json", "claude-plugins.local.json", "pi-claude-marketplace/state.json"].map(
      (file) => readTextIfPresent(path.join(root, file)),
    ),
  );
}

async function verify(theme) {
  const fixture = await startTuiFixture(theme);
  const { tui, sandbox, marketplace } = fixture;
  async function capture(name) {
    await captureTui(await tui.snapshot(), path.join(artifacts, `${theme}-${name}`), theme);
  }

  try {
    const userBefore = await scopeFiles(sandbox.agentDir);
    tui.sendLine(`/claude:plugin marketplace add ${marketplace} --scope project`);
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trim() === "● inspection-tools [project] (added)"),
      20_000,
      "marketplace added",
    );
    await capture("added-120x40");
    await openPicker(tui, "/claude:plugin browse");
    const formatter = "○ formatter-with-a-long-readable-name";
    const lint = "○ lint (available)  @inspection-tools  [project]";
    const key = async (name) => pressPickerKey(tui, name);
    const screen = () => currentPickerScreen(tui);
    const scopes = "Scope ^S: (x) All  ( ) Project  ( ) User";
    const checkControls = async (controls, hint) => {
      const { events, lines } = await tui.snapshot();
      assert.deepStrictEqual(pickerControls(lines), [controls]);
      assert.deepStrictEqual(await searchField(events), { focused: false, text: hint });
    };

    assert.deepStrictEqual(screen(), [
      "❯ " + formatter + " (available)  @inspection-tools  [project]",
      lint,
      "1\u20132 of 2",
    ]);
    await checkControls(scopes + "   Filters ^F   Bootstrap ^B", "Search plugins…");
    await capture("plugins-120x40");
    await tui.resize(80, 24);
    await tui.waitForQuiet(250, 20000);
    const first = formatter + "  @inspection-tools  [project]";
    await key("Down");
    assert.deepStrictEqual(screen(), [first, "❯ " + lint, "1\u20132 of 2"]);
    await key("Up");
    assert.deepStrictEqual(screen(), ["❯ " + first, lint, "1\u20132 of 2"]);
    await capture("plugins-80x24");
    await key("Down");
    assert.deepStrictEqual(screen(), [first, "❯ " + lint, "1\u20132 of 2"]);
    await checkControls(scopes + "   Filters ^F   Bootstrap ^B", "Search plugins…");
    await capture("focus-80x24");
    await key("Enter");
    assert.deepStrictEqual(screen().slice(-2), ["❯ Install", "Info"]);
    await key("Enter");
    assert.deepStrictEqual(screen().slice(-7), [
      "⚠ Plugins can run code on your computer.",
      "Install only plugins that you trust.",
      "Scope: Project (this repository)",
      "Configuration: (x) Base  ( ) Local",
      "[ ] Partial (omit unsupported components)",
      "[ ] Map model (Claude to Pi)",
      "❯ Install",
    ]);
    await capture("scope-80x24");
    await key("Enter");
    assert.deepStrictEqual(screen().slice(-7), [
      "Disable plugin",
      "Update now",
      "Reinstall",
      "Uninstall",
      "❯ Info",
      "✓ Installed lint.",
      "Changes applied. Reload now ^R",
    ]);
    await capture("installed-80x24");
    await key("Enter");
    assert.equal(screen()[0], "‹ Info");
    await key("Escape");
    assert.ok(screen().includes("❯ Info"));
    await key("Escape");
    assert.deepStrictEqual(screen(), [
      "❯ " + first,
      "1\u20131 of 1   Changes applied. Reload now ^R",
    ]);
    await key("Right");
    assert.deepStrictEqual(screen(), [
      "❯ ● lint (installed)  @inspection-tools  [project]",
      "1\u20131 of 1   Changes applied. Reload now ^R",
    ]);
    await checkControls(scopes + "   Actions ^A", "Search installed plugins…");
    await key("Escape");
    checkPickerClosed(tui);
    const mark = tui.markOutput();
    tui.sendLine("/claude:plugin list --installed");
    await tui.waitForScreen(
      (lines) =>
        lines.some(
          (line) =>
            line.includes("lint") &&
            line.includes("(installed)") &&
            tui.textAfter(mark).includes(line.trim()),
        ),
      20_000,
      "installed plugins in the editor",
    );
    const projectRoot = path.join(await realpath(sandbox.cwd), ".pi");
    const [config, local, state] = await scopeFiles(projectRoot);
    assert.equal(local, undefined);
    assert.deepStrictEqual(JSON.parse(config), {
      schemaVersion: 1,
      marketplaces: { "inspection-tools": { source: marketplace } },
      plugins: { "lint@inspection-tools": {} },
    });
    const installed = JSON.parse(state).marketplaces["inspection-tools"].plugins;
    assert.deepStrictEqual(
      Object.entries(installed).map(([name, plugin]) => ({
        name,
        version: plugin.version,
        enabled: plugin.enabled,
      })),
      [{ name: "lint", version: "2.0.0", enabled: true }],
    );
    assert.equal(
      await readFile(
        path.join(projectRoot, "pi-claude-marketplace/resources/skills/lint-skill/SKILL.md"),
        "utf8",
      ),
      `---\nname: lint-skill\ndescription: A skill of lint 2.0.0.\npi-claude-marketplace: ${JSON.stringify(
        {
          names: ["lint:lint-skill", "lint-skill"],
          pluginRoot: path.join(marketplace, "plugins/lint"),
          pluginData: path.join(projectRoot, "pi-claude-marketplace/data/inspection-tools/lint"),
        },
      )}\n---\n\nVersion 2.0.0.\n`,
    );
    assert.deepStrictEqual(await scopeFiles(sandbox.agentDir), userBefore);
    process.stdout.write(
      `${theme}: marketplace add, keyboard install, resize, screenshot replay, and scope isolation passed\n`,
    );
  } catch (error) {
    try {
      await capture("failure");
    } catch (captureError) {
      throw new AggregateError([error, captureError], "Journey and diagnostic capture failed", {
        cause: captureError,
      });
    }

    throw error;
  } finally {
    await fixture.close();
  }
}

for (const theme of ["dark", "light"]) {
  test(`adds a local marketplace and installs through the ${theme} terminal browser`, () =>
    verify(theme));
}
