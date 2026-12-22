/** @fileoverview Optional Cucumber import for isolated browser regression proofs. */

import assert from "node:assert/strict";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { AfterStep, Before, BeforeStep } from "@cucumber/cucumber";

import { productionCases } from "./tui-browser-cases.mjs";
import { indexCases, signature } from "./tui-case-audit.mjs";
import { scenarios } from "./tui-gherkin.mjs";

// Each scenario owns a fresh World and disposable home. Change just the
// observation under test, after the real action. Never edit the Gherkin.
const inventory = indexCases(productionCases, await scenarios());
const faults = process.env.TUI_CASE_FAULTS === "1";
const branch = Symbol("branch");
const restore = Symbol("restore");

AfterStep(function () {
  this[restore]?.();
  this[restore] = undefined;
});

Before(function ({ pickle }) {
  const row = inventory.get(signature(pickle));
  assert.ok(row, pickle.name);
  this[branch] = row;
  this.attach(
    JSON.stringify({ id: row.id, profile: this.parameters.mcpImplementation, faults }),
    "application/vnd.pi.browser+json",
  );
});

BeforeStep(async function ({ pickle, pickleStep }) {
  const { step, fault } = this[branch];
  if (!faults || pickle.steps[step - 1].id !== pickleStep.id) {
    return;
  }

  await inject(this, fault, pickleStep.text);
  this.attach(fault, "text/vnd.pi.browser-fault");
});

async function replace(file, content) {
  const temp = file + ".fault";
  await writeFile(temp, JSON.stringify(content), { flag: "wx" });
  await rename(temp, file);
}

async function json(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function duplicateLock(world) {
  const file = path.join(world.tokens.projectDir, "picker-trace.json");
  const trace = await json(file);
  const lock = path.join(world.scopeRoot("project"), "pi-claude-marketplace", ".state-lock");
  const ts = world.confirmation.start + 1;
  trace.traceEvents.push(
    { ts, id: "duplicate", ph: "b", args: { path: lock } },
    { ts, id: "duplicate", ph: "e", name: "mkdir" },
  );
  await replace(file, trace);
}

async function changeDeclaration(root, text, fault) {
  const [file] = text.match(/claude-plugins(?:\.local)?\.json/u);
  const target = path.join(root, file);
  const config = await json(target);
  if (fault === "lost adopted marketplace" || fault === "unexpected enabled field") {
    assert.deepEqual(config.plugins["app@tools"], {});
    const changed = structuredClone(config);
    if (fault === "lost adopted marketplace") {
      assert.equal(file, "claude-plugins.local.json");
      assert.ok(config.marketplaces.tools.source);
      delete changed.marketplaces.tools;
    } else {
      assert.equal(file, "claude-plugins.json");
      changed.plugins["app@tools"].enabled = false;
    }

    await replace(target, changed);
    assert.deepEqual(await json(target), changed);
    return;
  }

  if (fault === "wrong layer") {
    const other =
      file === "claude-plugins.json" ? "claude-plugins.local.json" : "claude-plugins.json";
    await replace(path.join(root, other), config);
  }

  await replace(target, { ...config, plugins: {} });
}

async function changeRecord(root, fault) {
  const file = path.join(root, "pi-claude-marketplace", "state.json");
  const state = await json(file);
  const { plugins } = state.marketplaces.tools;
  if (fault === "lost sibling") {
    delete plugins.app;
  } else if (fault === "pruned dependency") {
    assert.ok(plugins.lib);
    delete plugins.lib;
    await rename(
      path.join(root, "pi-claude-marketplace", "resources", "skills", "lib-skill"),
      path.join(root, "pruned-skill"),
    );
  } else {
    plugins.app.enabled = fault === "unchanged enabled";
  }

  await replace(file, state);
}

function alterRows(lines, fault) {
  const result = lines.slice();
  const first = result.findIndex((line, i) => i >= 3 && line.trim());
  const selected = result.findIndex((line) => line.trimStart().startsWith("❯"));
  switch (fault) {
    case "wrong configuration":
      return result.map((line) =>
        line.includes("Configuration:")
          ? line.replace(/\((x| )\)/gu, (_, mark) => (mark === "x" ? "( )" : "(x)"))
          : line,
      );
    case "false no change":
      return result.map((line) =>
        line.includes("app stays installed:") ? "  ⊘ No change." : line,
      );
    case "missing retention warning":
      return result.filter((line) => !line.includes("app stays installed:"));
    case "forged action":
      return result.map((line) => line.replace(/^ {2}│ ❯ Install/u, "  ❯ Install"));
    case "forged result":
      return result.map((line) => line.replace(/^ {2}│ ✓ Installed/u, "  ✓ Installed"));
    case "missing components":
      return result.map((line) => line.replace(/^ {2}Components: Skills/u, ""));
    case "lost row":
      result[first] = "";
      break;
    case "missing diagnostic":
      return result.filter((line) => !line.includes("Cannot read "));
    case "wrong scope":
      return result.map((line) => line.replace("User (all projects)", "Project (this repository)"));
    case "wrong description":
      result.splice(first + 1, 0, "  stale catalog description");
      break;
    case "order": {
      const index = selected >= 3 ? selected : first;
      const adjacent = result[index + 1].trim() ? index + 1 : index - 1;
      [result[index], result[adjacent]] = [result[adjacent], result[index]];
      break;
    }

    case "lost focus":
      result[selected] = result[selected].replace("❯", " ");
      break;
    case "stale offer": {
      const i = result.findIndex((line) => line.includes("Version:"));
      result[i] = result[i].replace("1.0.0", "2.0.0");
      break;
    }

    case "lingering overlay":
      result[1] = "  Plugins  Browse";
      result[result.length - 1] = "Esc back";
      break;
    case "wrong usage":
      return result.map((line) =>
        line.replace("Usage: /claude:plugin browse", "Usage: /claude:plugin list"),
      );
    default:
      assert.fail(fault);
  }

  return result;
}

function alterTerminal(tui, fault, text) {
  const snapshot = tui.snapshot.bind(tui);
  if (fault === "leaked source" || fault === "wrapped source leak") {
    const parts = fault === "leaked source" ? ["alice:demo@"] : ["PRIV\r\n", "    ATE8"];
    tui.snapshot = async () => {
      const frame = await snapshot();
      return {
        ...frame,
        events: [...frame.events, ...parts.map((text) => ({ kind: "output", text }))],
      };
    };

    return;
  }

  if (fault === "forged success" || fault === "wrong width") {
    tui.snapshot = async () => {
      const frame = await snapshot();
      if (fault === "forged success") {
        return { ...frame, lines: [...frame.lines, "  ✓ Installed app."] };
      }

      return { ...frame, columns: frame.columns - 1 };
    };

    return;
  }

  const read = tui.screenLines.bind(tui);
  if (fault === "lost result") {
    const [, result] = text.split('"');
    tui.screenLines = () => read().map((line) => line.replace(result, ""));
    return;
  }

  tui.screenLines = () => alterRows(read(), fault);
}

async function inject(world, fault, text) {
  const root = world.scopeRoot(text.includes("user scope") ? "user" : "project");
  switch (fault) {
    case "wrong message":
      world.lastResult().message = "Use /claude:plugin install instead.";
      return;
    case "printed notice":
      world.printModeRun.stdout = "Usage: /claude:plugin browse\n";
      return;
    case "missing skill": {
      const skills = path.join(root, "pi-claude-marketplace", "resources", "skills");
      const [name] = await readdir(skills);
      return rename(path.join(skills, name), path.join(root, "missing-skill"));
    }

    case "absent server":
      return rename(
        path.join(world.scopeRoot("user"), "mcp-adapter.json"),
        path.join(world.scopeRoot("user"), "missing-server"),
      );
    case "double lock":
      return duplicateLock(world);
    case "wrong plugin key":
    case "wrote other layer": {
      const file = path.join(root, "claude-plugins.local.json");
      const config = await json(file);
      const plugins = config.plugins;
      if (fault === "wrong plugin key") {
        plugins["other@tools"] = plugins["app@tools"];
        delete plugins["app@tools"];
      } else {
        plugins["app@tools"].enabled = false;
      }

      return replace(file, config);
    }

    case "write on cancel":
      await mkdir(root, { recursive: true });
      return replace(path.join(root, "claude-plugins.json"), {
        plugins: { "unexpected@tools": {} },
      });
    case "lost adopted marketplace":
    case "unexpected enabled field":
    case "lost declaration":
    case "wrong layer":
      return changeDeclaration(root, text, fault);
    case "disabled":
    case "changed sibling":
    case "unchanged enabled":
    case "lost sibling":
    case "pruned dependency":
      return changeRecord(root, fault);
    default: {
      const tui = world.requireTuiSession();
      const { snapshot, screenLines } = tui;
      world[restore] = () => Object.assign(tui, { snapshot, screenLines });
      return alterTerminal(tui, fault, text);
    }
  }
}
