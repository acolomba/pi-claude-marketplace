/**
 * @fileoverview The controls of the pinned browser that Pi does not have yet.
 * The comparison and the replayed scenarios leave out what an entry names. The
 * change that ships a control deletes its entry and every rule that names it.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export const pinTabs = ["Browse", "Installed", "Marketplaces", "Pending", "Messages", "Settings"];

/**
 * `rows` are whole rows of a page, without the marker. `page` is a row that a
 * page must have, and `on` the tab that it must belong to, before the rows count.
 * `tab` is a tab of the strip, and `hint` a part of the footer.
 */
export const unshipped = {
  "partial install": {
    page: /^ {2}Status: +⊖ partially available(?: |$)/u,
    rows: ["    Install", "  Install shows what Partial will omit."],
  },
  "install options": {
    rows: ["    [ ] Partial (omit unsupported components)", "    [ ] Map model (Claude to Pi)"],
  },
  "remote install": { page: /^ {2}Status: +◌ remote(?: |$)/u, rows: ["    Install"] },
  selection: { hint: " · Space select" },
  "selected plugins": { rows: [/^ {4}Selected plugins \(\d+\)$/u] },
  "plugin updates": {
    rows: [
      "    Update now",
      "    Reinstall",
      "    Update plugins",
      "    Reinstall plugins",
      "    Prune unused dependencies",
    ],
  },
  "removal options": { rows: ["    [ ] Keep data", "    [ ] Prune unused dependencies"] },
  "marketplace actions": {
    rows: [
      "    Update marketplace",
      "    Enable autoupdate",
      "    Remove marketplace",
      "    Bootstrap ^B",
      "    Add marketplace ^N   Actions ^A   Bootstrap ^B",
    ],
  },
  pending: { tab: "Pending" },
  autoapply: { on: "Settings", rows: ["    Autoapply", /^ {6}Effective: /u] },
  import: {
    on: "Settings",
    rows: ["    Import", "      Add marketplaces and plugins from Claude Code"],
  },
  reset: {
    on: "Settings",
    rows: ["    Reset", "      Preview a rebuild from the existing configuration"],
  },
  help: {
    on: "Settings",
    rows: ["    Help", "      Keys, plugin states and the command reference"],
    hint: " · ? help",
  },
};

/** The names that count now. No other milestone inherits what this one leaves out. */
export async function unshippedControls() {
  const state = await readFile(new URL("../.planning/STATE.md", import.meta.url), "utf8");
  return /^milestone: plugin-browser-tui$/m.test(state) ? Object.keys(unshipped) : [];
}

/** Whether Pi lacks the control `name`. Each rule asks this by the name of its entry. */
export function lacks(names, name) {
  assert.ok(Object.hasOwn(unshipped, name), "no entry for the control " + name);
  return names.includes(name);
}

/** The rows of a page that the entries `names` leave out, each with its entry. */
export function unshippedRows(names, lines, tab) {
  return names.flatMap((entry) => {
    const { page, on, rows = [] } = unshipped[entry];
    if ((on && on !== tab) || (page && !lines.some((line) => page.test(line)))) {
      return [];
    }

    return rows
      .map((row) => lines.find((line) => (row instanceof RegExp ? row.test(line) : row === line)))
      .filter((line) => line !== undefined)
      .map((line) => ({ entry, line }));
  });
}
