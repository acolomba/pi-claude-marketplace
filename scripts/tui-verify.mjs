/** @fileoverview Replays the local marketplace and browser journeys with visual artifacts. */

import assert from "node:assert/strict";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  cancelPicker,
  choosePickerRow,
  currentPickerScreen,
  openPicker,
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
    assert.deepStrictEqual(
      currentPickerScreen(tui).rows.map((row) => ({ label: row.label, selected: row.selected })),
      [{ label: "inspection-tools [project]", selected: true }],
    );
    await capture("marketplaces-120x40");
    await choosePickerRow(tui, "inspection-tools [project]");
    await capture("plugins-120x40");
    await tui.resize(80, 24);
    tui.typeText("\u001b[B");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.startsWith("→ [available] lint  ")),
      20_000,
      "lint focused after resize",
    );
    tui.typeText("\u001b[A");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.startsWith("→ [available] formatter-with-a-l  ")),
      20_000,
      "formatter focused after resize",
    );
    await capture("plugins-80x24");
    tui.typeText("\u001b[B");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.startsWith("→ [available] lint  ")),
      20_000,
      "lint focused",
    );
    await capture("focus-80x24");
    await choosePickerRow(tui, "[available] lint");
    await choosePickerRow(tui, "Install");
    tui.typeText("\u001b[B");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.startsWith("→ Project  ")),
      20_000,
      "Project focused",
    );
    await capture("scope-80x24");
    await choosePickerRow(tui, "Project");
    const screen = currentPickerScreen(tui);
    assert.equal(screen.title, "Install lint@inspection-tools [project/base]");
    assert.deepStrictEqual(
      screen.rows.filter((row) => row.selected).map((row) => row.label),
      ["Info"],
    );
    const installedLine = "● lint v2.0.0 (installed)";
    assert.deepStrictEqual(
      tui
        .screenLines()
        .map((line) => line.trim())
        .filter((line) => line === installedLine),
      [installedLine],
    );
    await capture("installed-80x24");
    tui.typeText("\u001b");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trim() === "Browse Claude Plugin Marketplaces"),
      20_000,
      "back to refreshed marketplaces",
    );
    await choosePickerRow(tui, "inspection-tools [project]");
    assert.deepStrictEqual(
      currentPickerScreen(tui).rows.map((row) => row.label),
      ["[available] formatter-with-a-l", "[installed] lint"],
    );
    await cancelPicker(tui);
    assert.ok(!tui.screenLines().some((line) => line.includes(installedLine)));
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
