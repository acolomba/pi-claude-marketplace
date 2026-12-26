/**
 * @fileoverview Steps about a bridged skill's aliases: a staged skill whose
 * stored names a user removed by hand, and typing an alias in Pi's terminal UI.
 */

import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, When } from "@cucumber/cucumber";

import { lastScriptReply, sendTerminalTurn } from "../../lib/scripted-model/terminal-turn.ts";
import { isStoredNamesLine, removeStoredSkillNames } from "../../lib/skill-files.ts";
import { readLogLengths } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// Pi shows its completion menu, with its selection marker, once it has the
// suggestions for the typed prefix, and redraws the input when Tab applies one.
const MENU_MARKER = "→ ";
const COMPLETION_MS = 10_000;

// A turn of the scripted model makes no request; it settles in well under this.
const TUI_TURN_MS = 30_000;

// The staged file of the skill `name` in the scope `scope`.
function stagedSkillFile(world: ScenarioWorld, name: string, scope: string): string {
  return path.join(
    world.scopeRoot(scope),
    "pi-claude-marketplace",
    "resources",
    "skills",
    name,
    "SKILL.md",
  );
}

// RMV-04: a staged skill whose frontmatter lost the names install stored, as a
// hand edit or a file staged before install stored them leaves it.
Given(
  "the staged skill {string} of the {word} scope holds no stored names",
  async function (this: ScenarioWorld, name: string, scope: string): Promise<void> {
    const file = stagedSkillFile(this, name, scope);
    await removeStoredSkillNames(file);
    const lines = (await readFile(file, "utf8")).split("\n");
    assert.deepStrictEqual(lines.filter(isStoredNamesLine), []);
  },
);

// D-RG5-04: a staged skill that Pi loaded and that a later edit broke.
Given(
  "the staged skill {string} of the {word} scope no longer parses",
  async function (this: ScenarioWorld, name: string, scope: string): Promise<void> {
    const file = stagedSkillFile(this, name, scope);
    await writeFile(file, "---\nname: [\n---\n\nReview the change.\n");
  },
);

// D-PO2-08: release 0.24 wrote the declared default of an option into the
// staged file, and nothing in the file says where the reference stood.
Given(
  "the staged skill {string} of the {word} scope holds {string} in place of {string}, as an earlier release wrote it",
  async function (
    this: ScenarioWorld,
    name: string,
    scope: string,
    written: string,
    reference: string,
  ): Promise<void> {
    const file = stagedSkillFile(this, name, scope);
    const staged = await readFile(file, "utf8");
    await writeFile(
      file,
      staged.replaceAll(reference, () => written),
    );
    const text = await readFile(file, "utf8");
    assert.deepStrictEqual(
      { written: text.includes(written), reference: text.includes(reference) },
      { written: true, reference: false },
    );
  },
);

// D-CF2-05: the whole TUI turn lives in this one step, so the session never
// outlives it in module state; its release stops the TUI's process group.
When(
  "the user completes the skill alias {string} in the terminal and sends it with {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, prefix: string, args: string): Promise<void> {
    const harness = this.profileHarness();
    const reply = await lastScriptReply(harness);
    const tui = await this.startTuiSession("scripted");
    const lengths = await readLogLengths(harness);

    const beforePrefix = tui.markOutput();
    tui.typeText(prefix);
    await tui.waitForTextAfter(MENU_MARKER, beforePrefix, COMPLETION_MS);
    const beforeTab = tui.markOutput();
    tui.typeText("\t");
    await tui.waitForTextAfter(prefix, beforeTab, COMPLETION_MS);
    const logs = await sendTerminalTurn(tui, args, {
      harness,
      lengths,
      reply,
      timeoutMs: TUI_TURN_MS,
    });
    this.recordTurn({
      prompt: `${prefix}\t${args}`,
      disposition: "interactive",
      records: [],
      logs,
    });
  },
);
