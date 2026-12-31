/** @fileoverview Optional Cucumber import for isolated browser regression proofs. */

import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { request } from "node:https";
import path from "node:path";

import { AfterStep, Before, BeforeStep } from "@cucumber/cucumber";

import {
  isControlRow,
  isWorkRow,
  searchField,
  sourceField,
} from "../features/lib/plugin-picker.ts";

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
  const { id, step, fault } = this[branch];
  if (!faults || pickle.steps[step - 1].id !== pickleStep.id) {
    return;
  }

  if (id === "M3-plain-cancel" || id === "M3-plain-confirm") {
    await changeRemovalFootprint(this, fault);
  } else if (id.startsWith("AA3-")) {
    const [, sibling, scope] =
      /^the "(claude-plugins(?:\.local)?\.json)" file of the (user|project) scope does not exist$/u.exec(
        pickleStep.text,
      );
    await writeFile(
      path.join(this.scopeRoot(scope), sibling),
      JSON.stringify({ autoapply: true }),
      {
        flag: "wx",
      },
    );
  } else if (id === "G6-dismiss") {
    // A message is on the screen only. The other siblings are in a file.
    await alterScreen(this, fault, pickleStep.text);
  } else {
    await inject(this, fault, pickleStep.text);
  }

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
  if (fault === "unsaved enable") {
    const plugin = config.plugins["app@tools"];
    assert.equal(plugin.enabled, true);
    plugin.enabled = false;
    return replace(target, config);
  }

  if (fault === "lost Base edit") {
    assert.equal(config.future, "keep");
    delete config.future;
    return replace(target, config);
  }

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

// Both assertions compare complete maps. Corrupt one file that must still
// match its saved bytes, after the editor has run the installed list.
async function changeRemovalFootprint(world, fault) {
  const cancel = fault === "write on cancel";
  assert.ok(cancel || fault === "lost sibling");
  const scope = cancel ? "project" : "user";
  const file = cancel ? "claude-plugins.json" : "pi-claude-marketplace/state.json";
  const target = path.join(world.scopeRoot(scope), file);
  const original = await readFile(target, "utf8");
  assert.equal(original, world.saved[scope].get(file));
  const document = JSON.parse(original);
  const plugins = cancel ? document.plugins : document.marketplaces.tools.plugins;
  const before = Object.keys(plugins);
  assert.deepEqual(before, [cancel ? "app@tools" : "app"]);
  if (cancel) {
    plugins["unexpected@tools"] = {};
  } else {
    delete plugins.app;
  }

  await replace(target, document);
  assert.deepEqual(await json(target), document);
  const after = Object.keys(plugins);
  assert.notDeepEqual(before, after);
  world.attach(
    JSON.stringify({ scope, file, before, after }),
    "application/vnd.pi.browser-observation+json",
  );
}

async function changeRecord(root, fault) {
  const file = path.join(root, "pi-claude-marketplace", "state.json");
  const state = await json(file);
  if (fault === "started member") {
    const { plugins } = state.marketplaces.gits;
    assert.ok(plugins.one && !plugins.two);
    plugins.two = structuredClone(plugins.one);
    return replace(file, state);
  }

  if (fault === "kept dependency") {
    const { lib } = state.marketplaces.extras.plugins;
    assert.strictEqual(lib.provenance, "explicit");
    lib.provenance = "dependency";
    return replace(file, state);
  }

  if (fault === "newer version") {
    const plugins = Object.values(state.marketplaces).flatMap((market) => market.plugins);
    const records = plugins.flatMap((market) => Object.values(market));
    assert.ok(records.length > 0);
    assert.ok(records.every(({ version }) => version === "1.0.0"));
    records[0].version = "2.0.0";
    return replace(file, state);
  }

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
  } else if (fault === "wider update") {
    assert.equal(plugins.app.version, "1.0.0");
    plugins.app.version = "2.0.0";
  } else {
    plugins.app.enabled = fault === "unchanged enabled";
  }

  await replace(file, state);
}

// The first three faults make Info say what the typed command does not.
const boxRow = /^( {2}[❯ ] )\[([ x])\]/u;

const rowFaults = {
  "wrong marketplace default": (lines) =>
    lines.map((line) => line.replace("refresh all marketplaces", "refresh User marketplaces")),
  "wrong recovery layer": (lines) =>
    lines.map((line) =>
      line.replace("Check claude-plugins.local.json.", "Check claude-plugins.json."),
    ),
  "lost removals": (lines) => lines.filter((line) => !line.includes("Removed generated files")),
  "unmasked marketplace": (lines) =>
    lines.map((line) => line.replace("Skipped marketplace ***", "Skipped marketplace visible")),
  "wrong import scope": (lines) =>
    lines.map((line) => line.replace("import --scope project", "import --scope user")),
  "wrong command": (lines) =>
    lines.map((line) => line.replace(/\/claude:plugin .+$/u, "/claude:plugin reset --keep-data")),
  "wrong target": (lines) =>
    lines.map((line) => line.replace("For one plugin or @<marketplace>", "For one plugin only")),
  "lost sweep": (lines) => lines.filter((line) => !line.includes("User: sweep complete.")),
  "wrong retry": (lines) =>
    lines.map((line) => line.replace(/reset --scope (user|project)/u, "reset")),
  "stale retry command": (lines) =>
    lines.map((line) => line.replace("apply --scope project", "reset --scope project")),
  "missing reinstall question": (lines) =>
    lines.filter((line) => !line.includes("Without it, the plugin")),
  "missing prune refusal": (lines) =>
    lines.filter((line) => !line.includes("More dependencies are unused.")),
  "missing cleanup warning": (lines) =>
    lines.filter((line) => !line.includes("Saved data may remain")),
  "wrong selection": (lines) =>
    lines.map((line) =>
      line
        .replace("lint@tools", "kit@tools")
        .replace("Selected plugins (1)", "Selected plugins (2)"),
    ),
  "missing Apply warning": (lines) => lines.filter((line) => !line.includes("Install will enable")),
  "missing new dependent": (lines) => lines.filter((line) => !line.includes("two@spare")),
  "missing retention after notice expires": (lines) =>
    lines.filter((line) => !line.includes("Kept because top@spare")),
  "missing second holder": (lines) => lines.filter((line) => !line.includes("two@spare")),
  "missing option": (lines) =>
    lines.filter((line) => !line.includes(" · required,") && !line.includes(" · optional,")),
  "exposed secret": (lines) => lines.map((line) => line.replace("******", "leaked")),
  "missing saved data warning": (lines) => lines.filter((line) => !line.includes("--keep-data")),
  "missing unused dependency": (lines) =>
    lines.filter((line) => !line.includes("lib@tools (unused dependency)")),
  "missing retention reason": (lines) =>
    lines.filter((line) => !line.includes("needed by top@spare")),
  "missing dependency error": (lines) =>
    lines.filter((line) => !line.includes("dependencies of lib@tools")),
  "missing holder warning": (lines) =>
    lines.filter((line) => !line.includes("dependencies of one@spare")),
  "missing failed plugin": (lines) => lines.map((line) => line.replace(" Failed: lib.", "")),
  "missing retained declaration": (lines) =>
    lines.filter((line) => !line.includes("lib@tools (declared in Base)")),
  "missing reload warning": (lines) =>
    lines.filter((line) => !line.includes("Reload after removal")),
  "missing needer": (lines) => lines.filter((line) => !line.includes("one@spare")),
  "missing refusal": (lines) => lines.filter((line) => !line.includes("needs lib@tools.")),
  "missing extra": (lines) => lines.filter((line) => !line.includes("extra@tools")),
  "parsed option": (lines) =>
    lines.map((line) => line.replace("unsupported source.", "missing source.")),
  "skipped bootstrap command": (lines) =>
    lines.map((line) =>
      line.replace(
        "Bootstrap skipped it. Typed Bootstrap targets User Base.",
        "/claude:plugin bootstrap",
      ),
    ),
  "option as source": (lines) =>
    lines.map((line) =>
      line.replace(
        "Source starts with --. Use the Add marketplace form.",
        "/claude:plugin marketplace add --local --scope user",
      ),
    ),
  "false support": (lines) =>
    lines.map((line) =>
      line
        .replace(/⊖ (.+) · unsupported.*$/u, "$1 · supported")
        .replace(/Compatibility unknown.*$/u, "Skills · supported"),
    ),
  "stale contents": (lines) =>
    lines.map((line) =>
      line.replace("Skills · supported", "Compatibility unknown until the source is fetched."),
    ),
  "stale state": (lines) => {
    const fact = lines.findIndex((line) => line.includes("Runtime: MCP server: web "));
    assert.ok(fact >= 0, "missing server fact");
    return lines.toSpliced(fact, 0, "    Runtime: MCP server: web \u00b7 not loaded");
  },
  "missing fact": (lines) =>
    lines.filter(
      (line) =>
        !/ (?:⊘ source missing|Option: |\{requires |Runtime: |Dependencies: |Required by: )/u.test(
          line,
        ),
    ),
  "lost omission": (lines) => {
    const sentence = / (?:Omitted: [^.]+\.|Some options are not set\.)/u;
    const said = lines.findIndex((line) => sentence.test(line));
    if (said >= 0) {
      return lines.with(said, lines[said].replace(sentence, ""));
    }

    const part = /^ +(?:\u2296 (?:Hook|MCP server): |The offered version leaves parts out: )/u;
    const row = lines.findIndex((line) => part.test(line));
    assert.ok(row >= 0, "nothing is left out");
    return lines.toSpliced(row, 1);
  },
  "wrong check": (lines) => {
    const row = lines.findIndex((line) => boxRow.test(line));
    assert.ok(row >= 0, "no plugin has a box");
    const turned = (_, start, mark) => start + (mark === "x" ? "[ ]" : "[x]");
    return lines.with(row, lines[row].replace(boxRow, turned));
  },
  "wrong selection count": (lines) => {
    const count = /(?<=i install |Install · )\d+/u;
    const row = lines.findIndex((line) => count.test(line));
    assert.ok(row >= 0, "nothing says how many plugins are checked");
    return lines.with(
      row,
      lines[row].replace(count, (n) => Number(n) + 1),
    );
  },
  "lost member": (lines) => {
    const row = lines.findLastIndex((line) => /^ {4}\u25cb \S+@\S+$/u.test(line.trimEnd()));
    assert.ok(row >= 0, "the list has no other plugin");
    return lines.toSpliced(row, 1);
  },
  "lost names": (lines) => {
    const names = /[✓⊘].* (?:and \d+ more|(?:Unavailable|Needs Partial): [^.]+\.)/u;
    const row = lines.findIndex((line) => names.test(line));
    assert.ok(row >= 0, "no result names a plugin that was left out");
    return lines.with(
      row,
      lines[row].replace(/ and \d+ more| (?:Unavailable|Needs Partial): [^.]+\./u, ""),
    );
  },
  "lost group": (lines) => {
    const group = / (?:Held|Not started|Disabled, not reinstalled): [^.]+\./u;
    const row = lines.findIndex((line) => /^ {2}[\u2713\u2298] /u.test(line) && group.test(line));
    assert.ok(row >= 0, "no result has a group of plugins that stayed");
    return lines.with(row, lines[row].replace(group, ""));
  },
  "lost hidden count": (lines) => {
    const count = / \(\d+ hidden\)/u;
    const row = lines.findIndex((line) => count.test(line));
    assert.ok(row >= 0, "no checked plugin is hidden");
    return lines.with(row, lines[row].replace(count, ""));
  },
  "wrong total": (lines) =>
    lines.with(1, lines[1].replace(/Messages(?: \(\d+\+?\))?/u, "Messages (9)")),
  "lost sibling": (lines) => {
    const row = lines.findIndex((line) => line.includes("✓ Disabled lint."));
    assert.ok(row >= 0, "missing message");
    return lines.toSpliced(row, 2);
  },
  "lingering result": (lines) => {
    assert.equal(lines.at(-4).trim(), "", "a result shows already");
    return lines.with(-4, "  ⊘ app stays installed: uninstall it from Local too.");
  },
  "lost progress": (lines) => {
    assert.ok(isWorkRow(lines.at(-4)), "no operation runs");
    return lines.with(-4, "");
  },
  "lost cancel": (lines) => {
    assert.ok(lines.at(-4).includes("Cancel ^X"), "nothing to cancel");
    return lines.with(-4, lines.at(-4).replace("Cancel ^X", ""));
  },
  "wrong reason": (lines) => {
    const reasons = [
      [": lock held.", ": network unreachable."],
      ["  ⊘ malformed mcp", "  ⊘ source missing"],
      ["Unavailable: ", "Failed: "],
      ["Installed as a dependency: ", "Not started: "],
      ["⊘ The offer changed. Check it again.", "✓ Installed app."],
      ["Local enables it. Choose Local", "Base enables it. Choose Base"],
      [
        "lib stays enabled. Disable top@tools first",
        "Disable failed for lib. Disable old@tools first",
      ],
      ["Still needed by top@tools.", "Pruned: top@tools."],
      ["app stays at 1.0.0: version 2.0.0 falls", "Updated app: 1.0.0 \u2192 2.0.0. It falls"],
      ["Also enabled: lib@tools.", "lib@tools installed (dependency enabled)"],
      ["app@tools [user]: unreadable.", "lib@tools [user]: unreadable."],
      [
        "The offered version leaves out:",
        "The current installation is supported. Updating introduces unsupported content:",
      ],
      ["Update failed for app: marketplace not added.", "A marketplace operation has failed."],
      ["Install failed for app: marketplace not added.", "A marketplace operation has failed."],
      ["Install failed for app: not in manifest.", "A plugin operation has failed."],
      ["Fetch failed for ghp: its marketplace does not offer it now.", "(no marketplaces)"],
      ["Disable failed for app: not installed", "No change. A plugin operation has failed"],
      [" Already updated: app@tools.", ""],
      ["\u2713 Reinstalled 1 plugin.", "\u2713 Reinstalled 1 plugin. Content left out: opt."],
      ["Pruned 1 unused dependency: fresh@tools", "Pruned 1 unused dependency: old@tools"],
      ["No longer added: gone.", "Already up to date: gone."],
      ["Updated 2 marketplaces: ghm, ghn.", "Updated 1 marketplace: ghm."],
    ];
    const reason = reasons.find(([text]) => lines.some((line) => line.includes(text)));
    assert.ok(reason, "no failure");
    return lines.map((line) => line.replace(...reason));
  },
  "false success": (lines) => {
    const open = "⊘ Needs Partial: ";
    assert.ok(
      lines.some((line) => line.includes(open)),
      "no plugin needs Partial",
    );
    return lines.map((line) => line.replace(open, "✓ Installed "));
  },
  "false reload": (lines) => {
    assert.equal(lines.at(-3).trim(), "", "a reload is offered already");
    return lines.with(-3, "  Changes applied. Reload now ^R");
  },
  "needless hint": (lines) => {
    const hint = "Enter select \u00b7 Esc back";
    assert.ok(lines.at(-1).includes(hint), "no question with one answer");
    return lines.with(-1, lines.at(-1).replace(hint, "Tab/\u2190\u2192 choose \u00b7 " + hint));
  },
  "repeated omission": (lines) => {
    const row = lines.findIndex((line) => line.includes("The offered version leaves out:"));
    const above = lines.findLast((line, index) => index < row && line.includes("⊘ "));
    assert.ok(above, "nothing is named above");
    return lines.toSpliced(row + 1, 0, above);
  },
  "hidden omission": (lines) => {
    const row = lines.findLastIndex(
      (line, index) => lines.indexOf(line) < index && /⊖ /u.test(line),
    );
    assert.ok(row >= 0, "no omission has the words of a row above");
    return lines.toSpliced(row, 1);
  },
  "false loss": (lines) => {
    const row = lines.findIndex((line) => line.includes("Option: key (required, not set)"));
    assert.ok(row >= 0, "no option without a value");
    return lines.toSpliced(row, 0, "    The offered version leaves out:");
  },
  "older offer": (lines) => {
    const row = lines.findIndex((line) => line.includes("Update available: 1.0.0 \u2192 3.0.0"));
    assert.ok(row >= 0, "no form names the newest offer");
    return lines.with(row, "    Installed and offered: 1.0.0");
  },
  "lost hints": (lines) => lines.toSpliced(-2, 2, "", ""),
  "forged action": (lines) => {
    const dismiss = lines.findIndex((line) => line.slice(4) === "Dismiss message");
    if (dismiss >= 0) {
      return lines.toSpliced(dismiss, 0, "    Open plugin");
    }

    const info = lines.findIndex((line) => line.slice(4) === "Info");
    assert.ok(info >= 0, "missing action");
    return lines.toSpliced(info, 0, "    Fetch");
  },
  "lost scope action": (lines) => {
    const row = lines.findIndex((line) => line.endsWith("Actions ^A"));
    assert.ok(row >= 0, "the scope control has no action");
    return lines.with(row, lines[row].replace(/ +Actions \^A$/u, ""));
  },
  "wrong value": (lines) => {
    const row = lines.findIndex((line) => line.trim() === "Autoupdate:  on (set in Base)");
    assert.ok(row >= 0, "autoupdate is not on");
    return lines.with(row, lines[row].replace("on (set in Base)", "off (set in Base)"));
  },
  "lost control": (lines) => {
    const row = lines.findIndex((line) => line.endsWith("   Bootstrap ^B"));
    assert.ok(row >= 0, "Bootstrap is no control");
    return lines.with(row, lines[row].replace("   Bootstrap ^B", ""));
  },
  "needless control": (lines) => {
    const row = lines.findIndex((line) => line.startsWith("    Scope ^S:"));
    assert.ok(row >= 0 && !lines[row].includes("Bootstrap"), "Bootstrap is a control already");
    return lines.with(row, lines[row].trimEnd() + "   Bootstrap ^B");
  },
  "lost action": (lines) => {
    assert.ok(
      lines.some((line) => line.startsWith("  ⊘ ")),
      "no failure",
    );
    return lines.filter((line) => line.slice(4) !== "Install");
  },
  "unnamed removal": (lines) => {
    const row = lines.findLastIndex((line) => line.includes("@tools (unused dependency)"));
    assert.ok(row >= 0, "the question names no unused dependency");
    return lines.toSpliced(row, 1);
  },
  "offered removal": (lines) => {
    const row = lines.findIndex((line) => /^ {2}[\u276f ] Cancel$/u.test(line.trimEnd()));
    assert.ok(row >= 0, "the question has another button than Cancel");
    return lines.with(row, lines[row].trimEnd() + "    Uninstall");
  },
  "lost versions": (lines) => {
    const step = /: \S+ \u2192 \S+(?=\.)/u;
    const row = lines.findIndex((line) => step.test(line));
    assert.ok(row >= 0, "no result names two versions");
    return lines.with(row, lines[row].replace(step, ""));
  },
  "stale retry": (lines) => lines.map((line) => line.replace("Dismiss message", "Retry")),
  "lost retry": (lines) => {
    const row = lines.findIndex((line) => line.slice(4) === "Retry");
    assert.ok(row >= 0, "no message offers Retry");
    return lines.toSpliced(row, 1);
  },
  "late pointer": (lines) => {
    const pointer = "\u2713 See Messages. ";
    const row = lines.findIndex((line) => line.startsWith("  " + pointer));
    assert.ok(row >= 0, "no result names Messages first");
    // The end of the result is its second row.
    const next = lines[row + 1].trimEnd() + " See Messages.";
    return lines.with(row, lines[row].replace(pointer, "\u2713 ")).with(row + 1, next);
  },
  "lost staging warning": (lines) =>
    lines.filter((line) => !line.includes("[helper] dropped fields: color")),
  "lost plugin line": (lines) => {
    const row = lines.findIndex((line) => /^ +\S+@\S+ \[(?:user|project)\]: /u.test(line));
    assert.ok(row >= 0, "no message has a line for a plugin");
    return lines.toSpliced(row, 1);
  },
  "lost option": (lines) => {
    const option = / --(?:local|partial|map-model|keep-data|dry-run)(?= |$)/u;
    const row = lines.findIndex((line) => line.includes("/claude:plugin ") && option.test(line));
    assert.ok(row >= 0, "no command has an option");
    return lines.with(row, lines[row].replace(option, ""));
  },
  "unquoted name": (lines) => {
    const row = lines.findIndex((line) => line.trimStart().startsWith("│ ❯"));
    assert.ok(row >= 0, "no quoted name");
    return lines.with(row, lines[row].replace("│ ", ""));
  },
  "lost marketplace warning": (lines) =>
    lines.filter(
      (line) =>
        !line.includes("Catalog cannot be read:") && !line.includes("No configuration declares"),
    ),
  "duplicate result": (lines) => lines.map((line) => line.replace("Messages (1)", "Messages (2)")),
  "lost notice": (lines) =>
    lines.with(-3, lines.at(-3).replace("Changes applied. Reload now ^R", "").trimEnd()),
};

function alterRows(lines, fault) {
  const result = lines.slice();
  const first = result.findIndex((line, i) => i >= 3 && line.trim() && !isControlRow(line));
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
    case "missing components":
      return result.map((line) => line.replace(/^ {2}Components: Skills/u, ""));
    case "lost row":
      result[first] = "";
      break;
    case "missing diagnostic":
      return result.filter((line) => !line.includes("Cannot read "));
    case "wrong scope":
      return result.map((line) =>
        line
          .replace("Apply Project changes", "Apply User changes")
          .replace("User (all projects)", "Project (this repository)")
          .replace("too.  [project]", "too.  [user]")
          .replace("Fetched ghp in Project", "Fetched ghp in User")
          .replace("Installed app.  [user]", "Installed app.  [project]"),
      );
    case "wrong description":
      result.splice(first + 1, 0, "  stale catalog description");
      break;
    case "installation order":
      return result.map((line) => line.replace("Installed:   app, lib", "Installed:   lib, app"));
    case "order": {
      const index = selected >= 3 ? selected : first;
      const adjacent = result[index + 1].trim() ? index + 1 : index - 1;
      [result[index], result[adjacent]] = [result[adjacent], result[index]];
      break;
    }

    case "lost focus":
      result[selected] = result[selected].replace("❯", " ");
      break;
    case "wrong neighbor":
      result[selected] = result[selected].replace("❯", " ");
      result[selected + 1] = result[selected + 1].replace(/^ {4}/u, "  ❯ ");
      break;
    case "stale offer": {
      const i = result.findIndex((line) => line.includes("Version:"));
      result[i] = result[i].replace(/[12](?=\.0\.0)/u, (major) => (major === "1" ? "2" : "1"));
      break;
    }

    case "lingering overlay":
      result[1] = "  Plugins  Browse";
      result[result.length - 1] = "Esc back";
      break;
    case "wrong count":
      return result.map((line) =>
        line
          .replace(/Filters \((\d+)\)/u, (_, count) => "Filters (" + (count - 1) + ")")
          .replace(/Fetched (\d+) plugins/u, (_, count) => "Fetched " + (count - 1) + " plugins"),
      );
    case "wrong range":
      return result.with(
        -3,
        result.at(-3).replace(/\u2013(\d+) of/u, (_, last) => "\u2013" + (last - 1) + " of"),
      );
    case "wrong usage":
      return result.map((line) =>
        line.replace("Usage: /claude:plugin browse", "Usage: /claude:plugin list"),
      );
    default:
      assert.fail(fault);
  }

  return result;
}

const sourceLeaks = new Map([
  ["leaked source", ["alice:demo@"]],
  ["leaked token", ["demo"]],
  ["partial query leak", ["private"]],
  ["wrapped source leak", ["PRIV\r\n", "    ATE8"]],
  ["wrapped token leak", ["de ┃\r\n", "    mo"]],
  ["wrapped query leak", ["pri ┃\r\n", "    vate"]],
]);

function forgeMarker(frame, fault, observe) {
  const marker = fault === "forged action" ? /^ {2}│ \u034f?❯/u : /^ {2}│ \u034f?[✓⊘]/u;
  const row = frame.lines.findIndex((line) => marker.test(line));
  assert.ok(row >= 0, "missing quoted catalog marker");
  const before = frame.lines[row];
  // Preserve the combining mark. Replace just the quote and its space so
  // the first visible glyph lands in the action column on terminal replay.
  const after = before.replace(/^ {2}│ /u, "  ");
  observe(before, after);
  const text = "\x1b[" + (row + 1) + ";1H\x1b[2K" + after;
  return { ...frame, events: [...frame.events, { kind: "output", text }] };
}

const characters = new Intl.Segmenter();
const fieldRow = /^ {2}[❯ ] ⌕ /u;
const sourceRow = /^ {2}[❯ ] Source: /u;

// Brings back the last offer that the search hides, or the marketplace itself.
function ignoreQuery(tui, names, observe) {
  const read = tui.screenLines.bind(tui);
  tui.screenLines = () => {
    const lines = read();
    const field = lines.findIndex((line) => fieldRow.test(line));
    assert.ok(field >= 3, "missing search field");
    const name = names.findLast((n) => !lines.some((line) => line.includes("○ " + n + " ")));
    assert.ok(name, "the search hides no plugin");
    const row = lines.some((line) => line.includes("No marketplaces match"))
      ? "    tools [project]"
      : "    [ ] ○ " + name + " (available)  @tools  [project]";
    observe(lines, lines.toSpliced(field + 1, 0, row));
    return lines.toSpliced(field + 1, 0, row);
  };
}

// Brings back the first plugin of the scope that is not chosen.
async function ignoreScope(world, tui, observe) {
  const read = tui.screenLines.bind(tui);
  const control = read().find((line) => line.startsWith("    Scope ^S:"));
  assert.match(control, /\(x\) (?:Project|User)/u, "every scope is shown");
  const [market, scope] = control.includes("(x) User") ? ["tools", "project"] : ["extras", "user"];
  const { plugins } = await json(world.requirePublished(market).manifestPath);
  const row = "    [ ] ○ " + plugins[0].name + " (available)  @" + market + "  [" + scope + "]";
  tui.screenLines = () => {
    const lines = read();
    const field = lines.findIndex((line) => fieldRow.test(line));
    assert.ok(field >= 3 && !lines.includes(row), "the scope hides no plugin");
    observe(lines, lines.toSpliced(field + 1, 0, row));
    return lines.toSpliced(field + 1, 0, row);
  };
}

function appendOutput(frame, text) {
  return { ...frame, events: [...frame.events, { kind: "output", text }] };
}

// Each fault draws the field again from the text on both sides of its caret.
const fieldFaults = {
  "lost question mark": (before, after) => ({ before: before.replace("?", ""), after }),
  "wrong caret": (before, after) => {
    const [next = " "] = Array.from(characters.segment(after), ({ segment }) => segment);
    return { before: before + next, after: after.slice(next.length) };
  },
  "lost cut": (_before, after) => ({ before: "", after }),
  "unwanted text": (before, after) => ({ before: before + "lint", after }),
  "submitted paste": (before, after) => ({ before: before + after }),
};

async function alterField(frame, fault, observe) {
  const isSource = frame.lines.some((line) => sourceRow.test(line));
  const [pattern, label, read] = isSource
    ? [sourceRow, "Source: ", sourceField]
    : [fieldRow, "⌕ ", searchField];
  const row = frame.lines.findIndex((line) => pattern.test(line));
  const field = await read(frame.events);
  const caret = field.text.indexOf("|");
  assert.ok(field.focused && caret >= 0, "missing caret");
  const { before, after } = fieldFaults[fault](
    field.text.slice(0, caret),
    field.text.slice(caret + 1),
  );
  let text = `\x1b[${row + 1};1H\x1b[0m\x1b[2K`;
  if (after === undefined) {
    // The marker goes to the first row of the list, as after Enter.
    const list = frame.lines.findIndex((line, i) => i > row && line.trim());
    text += "    " + label + before + `\x1b[${list + 1};3H❯`;
  } else {
    const [current = " "] = Array.from(characters.segment(after), ({ segment }) => segment);
    text += "  ❯ " + label + before + "\x1b[7m" + current + "\x1b[0m" + after.slice(current.length);
  }

  const altered = appendOutput(frame, text);
  observe(field, await read(altered.events));
  return altered;
}

function drawField(frame, observe) {
  assert.ok(!frame.lines.some((line) => fieldRow.test(line)), "the tab has a search field");
  const text = "    ⌕ Search installed plugins…";
  observe(frame.lines[3], text);
  return appendOutput(frame, "\x1b[4;1H\x1b[2K" + text);
}

function alterTerminal(tui, fault, text, observe) {
  const snapshot = tui.snapshot.bind(tui);
  const parts = sourceLeaks.get(fault);
  if (parts) {
    tui.snapshot = async () => {
      const frame = await snapshot();
      const events = [...frame.events, ...parts.map((text) => ({ kind: "output", text }))];
      observe(frame.events.slice(-1), events.slice(frame.events.length - 1));
      return { ...frame, events };
    };

    return;
  }

  if (fault === "unexpected field") {
    tui.snapshot = async () => drawField(await snapshot(), observe);
    return;
  }

  if (Object.hasOwn(fieldFaults, fault)) {
    tui.snapshot = async () => alterField(await snapshot(), fault, observe);
    return;
  }

  if (text.includes(" quotes ") && ["forged action", "forged result"].includes(fault)) {
    tui.snapshot = async () => forgeMarker(await snapshot(), fault, observe);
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
  if (fault === "stale acceptance") {
    const [, refusal = "✓ Nothing left to retry."] = text.split('"');
    tui.screenLines = () => {
      const lines = read();
      const row = lines.findIndex((line) => line.includes(refusal));
      assert.ok(row >= 0, "missing stale offer refusal");
      const accepted = lines[row].replace(
        refusal,
        "✓ Installed app. Changes applied. Reload now ^R",
      );
      observe(lines[row], accepted);
      return lines.with(row, accepted);
    };

    return;
  }

  if (fault === "lost final warning") {
    const warning = text.startsWith("the last warning")
      ? 'agent source "helper" at "[redacted path]'
      : " Running agents requires pi-subagents. Install pi-subagents to use them.";
    tui.screenLines = () => {
      const lines = read();
      const row = lines.findIndex((line) => line.includes(warning));
      assert.ok(row >= 0, "missing final warning");
      const changed = lines[row].replace(warning, "");
      observe(lines[row], changed);
      return lines.with(row, changed);
    };

    return;
  }

  if (fault === "lost result") {
    // A step without quotes shows every row, and the result has a mark of its own. In
    // Messages it stands two columns further to the right.
    const [, result = /^ {2}(?: {2})?[✓⊘] .*$/u] = text.split('"');
    tui.screenLines = () => read().map((line) => line.replace(result, ""));
    return;
  }

  tui.screenLines = () => (rowFaults[fault] ?? alterRows)(read(), fault);
}

async function alterScreen(world, fault, text) {
  const tui = world.requireTuiSession();
  const { snapshot, screenLines } = tui;
  world[restore] = () => Object.assign(tui, { snapshot, screenLines });
  const observe = (before, after) => {
    assert.notDeepEqual(before, after, fault);
    world.attach(JSON.stringify({ before, after }), "application/vnd.pi.browser-observation+json");
  };

  if (fault === "ignored query") {
    const { plugins } = await json(world.requirePublished("tools").manifestPath);
    return ignoreQuery(
      tui,
      plugins.map((p) => p.name),
      observe,
    );
  }

  if (fault === "ignored scope") {
    return ignoreScope(world, tui, observe);
  }

  return alterTerminal(tui, fault, text, observe);
}

async function changeLocalPlugins(root, fault) {
  const file = path.join(root, "claude-plugins.local.json");
  const config = await json(file);
  const plugins = config.plugins;
  if (fault === "wrong plugin key") {
    plugins["other@tools"] = plugins["app@tools"];
    delete plugins["app@tools"];
  } else {
    plugins["app@tools"].enabled = false;
  }

  await replace(file, config);
}

async function changeSavedData(root, fault, text) {
  const [, plugin, marketplace] = /of "([^"@]+)@([^"]+)" (?:in|from) the/u.exec(text);
  const folder = path.join(root, "pi-claude-marketplace", "data", marketplace, plugin);
  if (fault === "lingering data") {
    return mkdir(folder);
  }

  await rename(path.join(folder, "notes.txt"), path.join(folder, "lost.txt"));
}

async function dropModel(root) {
  const file = path.join(root, "agents", "pi-claude-marketplace-app-helper.md");
  const agent = await readFile(file, "utf8");
  const plain = agent.replace(/^ {2}originalModel: .+\n/mu, "");
  assert.notEqual(plain, agent, "no model");
  await writeFile(file, plain);
}

/** Sends the host of the scenario one more request, as a read of a plugin would. */
async function visitGitHost({ gitHost }) {
  const visit = request("https://" + gitHost.address + "/app/info/refs", {
    rejectUnauthorized: false,
  });
  visit.end();
  const [answer] = await once(visit, "response");
  answer.resume();
  await once(answer, "end");
}

const declarationFaults = new Set([
  "unsaved enable",
  "lost Base edit",
  "lost adopted marketplace",
  "unexpected enabled field",
  "lost declaration",
  "wrong layer",
]);

const recordFaults = new Set([
  "disabled",
  "changed sibling",
  "unchanged enabled",
  "lost sibling",
  "pruned dependency",
  "started member",
  "kept dependency",
  "newer version",
  "wider update",
]);

async function inject(world, fault, text) {
  const root = world.scopeRoot(text.includes("user scope") ? "user" : "project");
  if (declarationFaults.has(fault)) {
    return changeDeclaration(root, text, fault);
  }

  if (recordFaults.has(fault)) {
    return changeRecord(root, fault);
  }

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

    case "retained user link": {
      const data = path.join(root, "pi-claude-marketplace", "data");
      await mkdir(data, { recursive: true });
      return replace(path.join(data, "two"), "Saved.");
    }

    case "lost server owner": {
      const file = path.join(root, "mcp.json");
      const config = await json(file);
      assert.ok(config.mcpServers.mine);
      delete config.mcpServers.mine;
      return replace(file, config);
    }

    case "absent server":
      return rename(
        path.join(world.scopeRoot("user"), "mcp-adapter.json"),
        path.join(world.scopeRoot("user"), "missing-server"),
      );
    case "lingering data":
    case "lost data":
      return changeSavedData(root, fault, text);
    case "unexpected request":
      return visitGitHost(world);
    case "lost model":
      return dropModel(root);
    case "double lock":
      return duplicateLock(world);
    case "wrong plugin key":
    case "wrote other layer":
      return changeLocalPlugins(root, fault);
    case "changed project":
    case "write on cancel":
      await mkdir(root, { recursive: true });
      return replace(path.join(root, "claude-plugins.json"), {
        plugins: { "unexpected@tools": {} },
      });
    default:
      return alterScreen(world, fault, text);
  }
}
